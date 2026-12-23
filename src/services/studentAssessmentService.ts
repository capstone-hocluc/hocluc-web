import { getCourseExams, getCourseStudy, type CourseStudy, type CourseStudyQuiz, type CourseExamSummary } from './courseService'
import { getLearningProfileCourses } from './learningProfileService'
import { getFreeExams, type FreeExam } from './freeExamService'
import { getErrorMessage } from '../lib/errors'

export interface StudentAssessmentEntry {
  exam: CourseExamSummary | CourseStudyQuiz | FreeExam
  type: string
  courseIds: string[]
  courseTitles: string[]
}

export interface StudentAssessmentCatalog {
  items: StudentAssessmentEntry[]
  courses: { id: string; title: string }[]
  failures: { courseId: string; title: string; message: string }[]
}

export async function getStudentFreeAssessments(): Promise<StudentAssessmentCatalog> {
  const exams = await getFreeExams()
  const courses = new Map<string, { id: string; title: string }>()
  exams.forEach(exam => {
    if (exam.courseId) courses.set(exam.courseId, { id: exam.courseId, title: exam.courseTitle || 'Khóa học' })
  })
  return {
    items: exams.map(exam => ({ exam, type: 'PLACEMENT', courseIds: exam.courseId ? [exam.courseId] : [], courseTitles: exam.courseTitle ? [exam.courseTitle] : [] })),
    courses: [...courses.values()], failures: [],
  }
}

export async function getStudentCourseAssessments(): Promise<StudentAssessmentCatalog> {
  const courses = await getLearningProfileCourses()
  return getCourseAssessmentCatalog(courses.map(({ enrollment, study, error }) => ({
    id: enrollment.course.id, title: enrollment.course.title, study, error,
  })))
}

/** Collect the same course and included-course quizzes used by the practice catalog. */
export async function getCourseAssessmentCatalog(courses: {
  id: string; title: string; study: CourseStudy | null; error: string | null
}[]): Promise<StudentAssessmentCatalog> {
  const items = new Map<string, StudentAssessmentEntry>()
  const failures: StudentAssessmentCatalog['failures'] = []
  const addStudy = (study: CourseStudy, courseId: string, courseTitle: string) => {
    const add = (exam: CourseStudyQuiz | CourseExamSummary) => {
      if (exam.type === 'PLACEMENT') return
      const existing = items.get(exam.id)
      if (existing) {
        if (!existing.courseIds.includes(courseId)) { existing.courseIds.push(courseId); existing.courseTitles.push(courseTitle) }
      } else items.set(exam.id, { exam, type: exam.type, courseIds: [courseId], courseTitles: [courseTitle] })
    }
    study.exams?.forEach(add)
    study.phases.forEach(phase => phase.sections.forEach(section => section.chapters.forEach(chapter => {
      chapter.quizzes.forEach(add)
      chapter.lessons.forEach(lesson => lesson.quizzes.forEach(add))
    })))
  }
  const knownStudies = new Map(courses.filter(course => course.study).map(course => [course.id, course.study!]))
  const gifts = new Map<string, { title: string; roots: { id: string; title: string }[] }>()
  courses.forEach(({ id, title, study, error }) => {
    const root = { id, title }
    if (!study) { failures.push({ courseId: root.id, title: root.title, message: error || 'Chưa tải được nội dung khóa học.' }); return }
    addStudy(study, root.id, root.title)
    study.phases.forEach(phase => phase.gifts.forEach(gift => {
      const existing = gifts.get(gift.courseId)
      if (existing) { if (!existing.roots.some(item => item.id === root.id)) existing.roots.push(root) }
      else gifts.set(gift.courseId, { title: gift.title, roots: [root] })
    }))
  })
  const giftEntries = [...gifts]
  for (let offset = 0; offset < giftEntries.length; offset += 4) {
    await Promise.all(giftEntries.slice(offset, offset + 4).map(async ([id, gift]) => {
      try {
        const study = knownStudies.get(id) ?? await getCourseStudy(id)
        gift.roots.forEach(root => addStudy(study, root.id, root.title))
      } catch (error) {
        gift.roots.forEach(root => failures.push({ courseId: root.id, title: `${root.title} · ${gift.title}`, message: getErrorMessage(error) }))
      }
    }))
  }
  return { items: [...items.values()], courses: courses.map(({ id, title }) => ({ id, title })), failures }
}

/** Include chapter, lesson and bundled-course quizzes on the course's own exam tab. */
export async function getCourseStudyAssessments(study: CourseStudy): Promise<StudentAssessmentCatalog> {
  const [catalog, direct] = await Promise.all([
    getCourseAssessmentCatalog([{ id: study.courseId, title: study.title, study, error: null }]),
    getCourseExams(study.courseId).then(exams => ({ exams, error: null as unknown }))
      .catch((error: unknown) => ({ exams: [] as CourseExamSummary[], error })),
  ])
  // With nothing else to list, the tab says why it is empty instead of "no exam yet".
  if (direct.error && catalog.items.length === 0) throw direct.error
  const byId = new Map(catalog.items.map(item => [item.exam.id, item]))
  for (const exam of direct.exams) {
    if (exam.type !== 'PLACEMENT') byId.set(exam.id, {
      exam, type: exam.type, courseIds: [study.courseId], courseTitles: [study.title],
    })
  }
  if (direct.error) catalog.failures.push({ courseId: study.courseId, title: study.title, message: getErrorMessage(direct.error) })
  return { ...catalog, items: [...byId.values()] }
}
