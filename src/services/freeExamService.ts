import { ApiError, request } from '../lib/api'
import { getMainCourses, getMyCourses } from './courseService'
import { getAttemptReview, getQuiz, type PlacementCategoryResult } from './assessmentService'

export interface FreeExam {
  id: string
  title: string
  description: string | null
  durationMinutes: number | null
  questionCount: number
  maxAttempts: number
  practiceAllowed: boolean
  availableFrom: string | null
  availableUntil: string | null
  courseId: string | null
  courseTitle: string | null
  publishedAt: string | null
  attemptsUsed: number | null
  bestPercentage: number | null
  locked: boolean | null
  lockReason: string | null
  inProgressAttemptId: string | null
}

export interface CourseCompetency {
  courseId: string | null
  courseTitle: string
  studentId: string
  examCount: number
  totalQuestions: number
  correctCount: number
  wrongCount: number
  score: number | null
  maxScore: number | null
  overallPercentage: number | null
  timeSpentSeconds: number
  level: string | null
  weakCategoryId: string | null
  weakCategoryName: string | null
  strongCategoryId: string | null
  strongCategoryName: string | null
  categories: PlacementCategoryResult[]
  exams: { quizId: string; quizTitle: string; attemptId: string; submittedAt: string | null; score: number; maxScore: number; percentage: number }[]
  pendingExams: { quizId: string; quizTitle: string; durationMinutes: number | null }[]
}

export async function getFreeExams(courseId?: string): Promise<FreeExam[]> {
  const response = await request<FreeExam[]>(`/api/v1/free-exams${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`, { optionalAuth: true })
  if (!Array.isArray(response.data)) throw new Error('Không thể tải danh sách đề thi miễn phí.')
  // Preserve the backend's publication/creation ordering, including older papers without publishedAt.
  return response.data
}

export async function getCourseCompetency(courseId: string): Promise<CourseCompetency> {
  const response = await request<CourseCompetency>(`/api/v1/courses/${encodeURIComponent(courseId)}/competency`, { auth: true })
  if (!response.data) throw new Error('Không thể tải đánh giá năng lực.')
  return response.data
}

export async function getGeneralCompetency(): Promise<CourseCompetency> {
  try {
    const response = await request<CourseCompetency>('/api/v1/assessments/competency/me', { auth: true })
    if (!response.data) throw new Error('Không thể tải đánh giá năng lực chung.')
    return response.data
  } catch (error) {
    // Older deployed APIs do not expose the aggregate endpoint yet.
    if (!(error instanceof ApiError) || ![404, 405].includes(error.status)) throw error
    return getGeneralCompetencyFromResults()
  }
}

async function getGeneralCompetencyFromResults(): Promise<CourseCompetency> {
  const freeExams = await getFreeExams()
  const quizzes = await Promise.all(freeExams.map(exam => getQuiz(exam.id)))
  const placements = quizzes.filter(quiz => quiz.type === 'PLACEMENT')
  const sittings = placements.flatMap(quiz => {
    const graded = quiz.attempts.filter(attempt => attempt.status === 'GRADED')
    if (graded.some(attempt => !attempt.mode)) {
      throw new Error('API chưa cung cấp chế độ làm bài để tổng hợp đánh giá. Vui lòng cập nhật backend.')
    }
    const first = graded.filter(attempt => attempt.mode === 'EXAM')
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0]
    return first ? [{ quiz, attempt: first }] : []
  })
  const reviews = await Promise.all(sittings.map(({ attempt }) => getAttemptReview(attempt.attemptId)))
  const subjects = new Map<string, PlacementCategoryResult>()
  reviews.forEach(review => review.questions.forEach(question => {
    if (!question.categoryId || !question.categoryName) return
    const row = subjects.get(question.categoryId) ?? {
      categoryId: question.categoryId, categoryName: question.categoryName,
      correctCount: 0, wrongCount: 0, totalCount: 0, score: 0, percentage: 0,
    }
    row.totalCount++
    if (question.correct) row.correctCount++
    else row.wrongCount++
    row.score = row.correctCount
    row.percentage = Math.round(row.correctCount / row.totalCount * 10000) / 100
    subjects.set(row.categoryId, row)
  }))
  const exams = sittings.map(({ quiz, attempt }, index) => ({
    quizId: quiz.id, quizTitle: quiz.title, attemptId: attempt.attemptId,
    submittedAt: attempt.submittedAt, score: attempt.score,
    maxScore: attempt.maxScore ?? reviews[index].totalQuestions, percentage: attempt.percentage,
  }))
  const score = exams.reduce((sum, exam) => sum + exam.score, 0)
  const maxScore = exams.reduce((sum, exam) => sum + exam.maxScore, 0)
  const overallPercentage = maxScore ? Math.round(score / maxScore * 10000) / 100 : null
  const categories = [...subjects.values()].sort((a, b) => a.percentage - b.percentage)
  const totalQuestions = reviews.reduce((sum, review) => sum + review.totalQuestions, 0)
  const correctCount = reviews.reduce((sum, review) => sum + review.correctCount, 0)
  return {
    courseId: null, courseTitle: 'Đánh giá chung', studentId: '',
    examCount: exams.length, totalQuestions, correctCount, wrongCount: totalQuestions - correctCount,
    score: exams.length ? score : null, maxScore: exams.length ? maxScore : null, overallPercentage,
    timeSpentSeconds: sittings.reduce((sum, { attempt }) => sum + (attempt.timeSpentSeconds ?? 0), 0),
    level: overallPercentage == null ? null : overallPercentage < 50 ? 'BEGINNER' : overallPercentage <= 80 ? 'INTERMEDIATE' : 'ADVANCED',
    weakCategoryId: categories[0]?.categoryId ?? null, weakCategoryName: categories[0]?.categoryName ?? null,
    strongCategoryId: categories.at(-1)?.categoryId ?? null, strongCategoryName: categories.at(-1)?.categoryName ?? null,
    categories, exams, pendingExams: [],
  }
}

export async function getCompetencyCourses() {
  const [catalog, exams, enrollments] = await Promise.all([getMainCourses(), getFreeExams(), getMyCourses()])
  const courses = new Map((catalog.data ?? []).map(course => [course.id, { id: course.id, title: course.title }]))
  for (const { course } of enrollments.data ?? []) {
    courses.set(course.id, { id: course.id, title: course.title })
  }
  exams.forEach(exam => {
    if (exam.courseId && exam.courseTitle) courses.set(exam.courseId, { id: exam.courseId, title: exam.courseTitle })
  })
  return [...courses.values()]
}

export const freeExamsPath = (courseId?: string) => `/free-exams${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`
export const competencyPath = (courseId: string) => `/student/learning-profile?tab=learning&courseId=${encodeURIComponent(courseId)}`
