import type { CourseStudy, CourseStudyQuiz } from '../services/courseService'
import type { RoadmapPhase } from '../services/roadmapService'

export interface PhaseAssessments {
  afterLesson: Map<string, CourseStudyQuiz[]>
  atEnd: CourseStudyQuiz[]
}

/** Place each assessment once beside its last relevant lesson in the roadmap. */
export function arrangeRoadmapAssessments(phases: RoadmapPhase[], studies: CourseStudy[]) {
  const plan: PhaseAssessments[] = phases.map(() => ({ afterLesson: new Map(), atEnd: [] }))
  if (!plan.length) return plan
  const lessons = new Map(studies.flatMap(study => study.phases.flatMap(phase => phase.sections.flatMap(section =>
    section.chapters.flatMap(chapter => chapter.lessons.map(lesson => [lesson.id, lesson] as const))))))
  const used = new Set<string>()
  // A quiz lesson already has its own tile and action.
  for (const item of phases.flatMap(phase => phase.lessons)) {
    const lesson = lessons.get(item.lessonId)
    if (lesson?.contentType === 'QUIZ' || lesson?.contentType === 'ASSIGNMENT') {
      const quiz = lesson.quizzes.find(quiz => quiz.id === item.quizId) ?? lesson.quizzes[0]
      if (quiz) used.add(quiz.id)
    }
  }
  const positions = new Map<string, { phase: number; lesson: string }>()
  const chapters = new Map<string, { phase: number; lesson: string }>()
  phases.forEach((phase, index) => {
    const visible = phase.lessons.filter(lesson => lesson.state !== 'SKIPPED_MASTERED')
    for (const lesson of visible) {
      const position = { phase: index, lesson: lesson.lessonId }
      positions.set(lesson.lessonId, position)
      chapters.set(lesson.chapterId, position)
    }
    // Chapters containing only skipped lessons still need their assessments.
    for (const lesson of phase.lessons) {
      if (!chapters.has(lesson.chapterId)) chapters.set(lesson.chapterId, { phase: index, lesson: '' })
    }
  })
  const add = (quiz: CourseStudyQuiz, position?: { phase: number; lesson: string }) => {
    if (used.has(quiz.id) || quiz.type === 'PLACEMENT') return
    used.add(quiz.id)
    const target = plan[position?.phase ?? plan.length - 1]
    if (!position?.lesson) target.atEnd.push(quiz)
    else target.afterLesson.set(position.lesson, [...(target.afterLesson.get(position.lesson) ?? []), quiz])
  }
  for (const study of studies) {
    for (const phase of study.phases) for (const section of phase.sections) for (const chapter of section.chapters) {
      for (const quiz of chapter.quizzes) add(quiz, chapters.get(chapter.id))
    }
  }
  for (const lesson of lessons.values()) {
    for (const quiz of lesson.quizzes) add(quiz, positions.get(lesson.id))
  }
  for (const study of studies) {
    for (const quiz of study.exams ?? []) add(quiz)
  }
  return plan
}
