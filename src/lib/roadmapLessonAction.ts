import type { CourseStudyLesson } from '../services/courseService'
import type { RoadmapLessonItem } from '../services/roadmapService'

export function roadmapLessonAction(lesson: RoadmapLessonItem, study?: CourseStudyLesson) {
  if (study?.contentType === 'QUIZ' || study?.contentType === 'ASSIGNMENT') {
    const quiz = study.quizzes.find(item => item.id === lesson.quizId) ?? study.quizzes[0]
    const done = Boolean(quiz && quiz.attemptsUsed > 0 && !quiz.inProgressAttemptId)
    return { label: done ? 'Xem bài' : 'Làm bài', quizId: quiz?.id ?? null }
  }
  return { label: lesson.state === 'COMPLETED' ? 'Xem lại' : 'Học bài', quizId: null }
}
