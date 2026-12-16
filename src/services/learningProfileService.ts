import { ApiError } from '../lib/api'
import { getPlacementAttemptHistory, getPlacementResult, getQuizAttemptHistory, type QuizAttemptSummary } from './assessmentService'
import { getCourseStudy, getMyCourses, type CourseStudy, type MyCourseEnrollment } from './courseService'
import { getErrorMessage } from '../lib/errors'

/** An absent placement is expected. Network, permission and server errors remain visible. */
export async function getLearningProfilePlacement() {
  try {
    return await getPlacementResult()
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && error.code === 'PLACEMENT_RESULT_NOT_FOUND') return null
    throw error
  }
}

export async function getLearningProfileHistory() {
  try { return await getPlacementAttemptHistory() }
  catch (error) {
    if (error instanceof ApiError && error.status === 404 && error.code === 'PLACEMENT_QUIZ_NOT_FOUND') return null
    throw error
  }
}

export interface LearningProfileCourse {
  enrollment: MyCourseEnrollment
  study: CourseStudy | null
  error: string | null
}

export interface LearningCourseQuiz {
  id: string
  title: string
  type: string
  best: number | null
  courseId: string
  courseTitle: string
  attemptsUsed?: number
}

export interface LearningQuizAttempt extends QuizAttemptSummary {
  quizId: string
  quizTitle: string
  quizType: string
}

let runningHistories = 0
const waitingHistories: (() => void)[] = []
async function loadQuizHistoryLimited(quizId: string, cancelled: () => boolean) {
  if (runningHistories < 4) runningHistories++
  else await new Promise<void>(resolve => waitingHistories.push(resolve))
  try { return cancelled() ? [] : await getQuizAttemptHistory(quizId) }
  finally {
    const next = waitingHistories.shift()
    if (next) next()
    else runningHistories--
  }
}

/** The BE exposes history per quiz. Load only the selected scope, at most four at once. */
export async function getLearningQuizHistory(quizzes: LearningCourseQuiz[], onProgress?: (result: {
  attempts: LearningQuizAttempt[]; failures: { quizId: string; title: string; message: string }[]; loaded: number
}) => void, cancelled: () => boolean = () => false) {
  const unique = [...new Map(quizzes.map(quiz => [quiz.id, quiz])).values()]
  const attempts: LearningQuizAttempt[] = []
  const failures: { quizId: string; title: string; message: string }[] = []
  let firstError: unknown
  let nextIndex = 0
  let finished = 0
  await Promise.all(Array.from({ length: Math.min(4, unique.length) }, async () => {
    while (nextIndex < unique.length && !cancelled()) {
      const quiz = unique[nextIndex++]
      try {
        const history = await loadQuizHistoryLimited(quiz.id, cancelled)
        attempts.push(...history.map(attempt => ({ ...attempt, quizId: quiz.id, quizTitle: quiz.title, quizType: quiz.type })))
      } catch (error) {
        firstError ??= error
        failures.push({ quizId: quiz.id, title: quiz.title, message: getErrorMessage(error) })
      }
      finished++
      if (!cancelled() && onProgress && (finished === 1 || finished % 4 === 0 || finished === unique.length)) {
        onProgress({ attempts: [...attempts], failures: [...failures], loaded: finished - failures.length })
      }
    }
  }))
  if (unique.length && failures.length === unique.length) throw firstError
  return { attempts, failures, loaded: unique.length - failures.length }
}

/** Deduplicate a quiz that may appear at chapter and lesson level in a course. */
export function getLearningCourseQuizzes(courses: LearningProfileCourse[]): LearningCourseQuiz[] {
  const quizzes = new Map<string, LearningCourseQuiz>()
  for (const { study, enrollment: { course } } of courses) {
    const source = study?.phases.flatMap(phase => phase.sections.flatMap(section => section.chapters.flatMap(chapter =>
      [...chapter.quizzes, ...chapter.lessons.flatMap(lesson => lesson.quizzes)]
    ))) ?? []
    for (const quiz of [...source, ...(study?.exams ?? [])]) {
      const key = `${course.id}:${quiz.id}`
      if (!quizzes.has(key)) quizzes.set(key, {
        id: quiz.id, title: quiz.title, type: quiz.type, best: quiz.bestPercentage ?? null, attemptsUsed: quiz.attemptsUsed,
        courseId: course.id, courseTitle: course.title,
      })
    }
  }
  return [...quizzes.values()]
}

/** MAIN courses can include SECTION courses whose quizzes live in their own study endpoint. */
export async function getLearningCourseQuizCatalog(courses: LearningProfileCourse[], knownCourses = courses,
  onProgress?: (catalog: { quizzes: LearningCourseQuiz[]; failures: { title: string; message: string }[] }) => void,
  cancelled: () => boolean = () => false) {
  const quizzes = getLearningCourseQuizzes(courses)
  const failures: { title: string; message: string }[] = courses.filter(item => !item.study)
    .map(item => ({ title: item.enrollment.course.title, message: item.error || 'Chưa tải được nội dung khóa học.' }))
  const studies = new Map(knownCourses.filter(item => item.study).map(item => [item.enrollment.course.id, item.study!]))
  const gifts = new Map<string, { title: string; roots: LearningProfileCourse[] }>()
  for (const root of courses) {
    for (const gift of root.study?.phases.flatMap(phase => phase.gifts ?? []) ?? []) {
      if (gift.courseId === root.enrollment.course.id) continue
      const entry = gifts.get(gift.courseId) ?? { title: gift.title, roots: [] }
      if (!entry.roots.includes(root)) entry.roots.push(root)
      gifts.set(gift.courseId, entry)
    }
  }
  const entries = [...gifts]
  const snapshot = () => ({ quizzes: [...new Map(quizzes.map(quiz => [`${quiz.courseId}:${quiz.id}`, quiz])).values()], failures: [...failures] })
  if (!cancelled()) onProgress?.(snapshot())
  let nextIndex = 0
  await Promise.all(Array.from({ length: Math.min(4, entries.length) }, async () => {
    while (nextIndex < entries.length && !cancelled()) {
      const [id, gift] = entries[nextIndex++]
      try {
        const study = studies.get(id) ?? await getCourseStudy(id)
        gift.roots.forEach(root => quizzes.push(...getLearningCourseQuizzes([{ ...root, study }])))
      } catch (error) {
        failures.push({ title: gift.title, message: getErrorMessage(error) })
      }
      if (!cancelled()) onProgress?.(snapshot())
    }
  }))
  return snapshot()
}

/** Keep an individual course failure visible; bound concurrent study requests. */
export async function getLearningProfileCourses(): Promise<LearningProfileCourse[]> {
  const response = await getMyCourses()
  if (!Array.isArray(response.data)) throw new Error('Không thể tải danh sách khóa học.')
  const enrollments = [...new Map(response.data.map((item) => [item.course.id, item])).values()]
  // The ownership API exposes enrollment time, not order paidAt. Missing dates stay last.
  const timestamp = (value?: string) => {
    const parsed = Date.parse(value ?? '')
    return Number.isFinite(parsed) ? parsed : null
  }
  enrollments.sort((a, b) => {
    const first = timestamp(a.enrolledAt)
    const second = timestamp(b.enrolledAt)
    if (first === null) return second === null ? 0 : 1
    if (second === null) return -1
    return second - first
  })
  const courses: LearningProfileCourse[] = new Array(enrollments.length)
  let nextIndex = 0
  await Promise.all(Array.from({ length: Math.min(4, enrollments.length) }, async () => {
    while (nextIndex < enrollments.length) {
      const index = nextIndex++
      const enrollment = enrollments[index]
      try {
        courses[index] = { enrollment, study: await getCourseStudy(enrollment.course.id), error: null }
      } catch (error) {
        courses[index] = { enrollment, study: null, error: getErrorMessage(error) }
      }
    }
  }))
  return courses
}
