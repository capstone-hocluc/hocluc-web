import { useState } from 'react'
import { usePageResource } from '../../../../hooks/usePageResource'
import type { CourseQuizType } from '../../../../lib/quiz-types'
import type { AiQuizExport } from '../../../../services/aiAssistantService'
import { getQuizChapterLessons, getQuizCourseChapters, getQuizCourses } from '../../../../services/quizCourseService'
import type { SaveUse } from './save-exam'

/**
 * Where a quiz made from the exam hangs: a mock exam on a main course, a placement test on one optionally, a course
 * quiz on a chapter or a lesson of any course the viewer manages.
 */
export function useQuizPlace(use: SaveUse) {
  const [quizType, setQuizType] = useState<CourseQuizType>('LESSON')
  const [courseId, setCourseId] = useState('')
  const [chapterId, setChapterId] = useState('')
  const [lessonId, setLessonId] = useState('')

  const courseOnly = use === 'EXAM' || use === 'PLACEMENT'
  const needsLesson = use === 'QUIZ' && quizType !== 'CHAPTER'
  const courses = usePageResource(
    () => (use === 'BANK' ? Promise.resolve(null) : getQuizCourses(courseOnly ? 'MAIN' : undefined)),
    [use === 'BANK', courseOnly]
  )
  const course = usePageResource(
    () => (courseId && use === 'QUIZ' ? getQuizCourseChapters(courseId) : Promise.resolve(null)),
    [courseId, use]
  )
  const chapters = course.status === 'ready' && course.data?.id === courseId ? course.data.chapters : []
  const lessons = usePageResource(
    () => (chapterId && needsLesson ? getQuizChapterLessons(chapterId) : Promise.resolve(null)),
    [chapterId, needsLesson]
  )
  const lessonOptions = lessons.status === 'ready' && lessons.data?.chapterId === chapterId ? lessons.data.lessons : []

  const chosen =
    use === 'PLACEMENT' || (use === 'EXAM' ? Boolean(courseId) : needsLesson ? Boolean(lessonId) : Boolean(chapterId))

  /** The place part of the export request; null for the bank or while the place is not chosen. */
  function target(): Pick<AiQuizExport, 'type' | 'courseId' | 'chapterId' | 'lessonId'> | null {
    if (use === 'BANK' || !chosen) return null
    if (courseOnly) return { type: use, courseId: courseId || undefined }
    return needsLesson ? { type: quizType, lessonId } : { type: 'CHAPTER', chapterId }
  }

  return {
    quizType,
    courseId,
    chapterId,
    lessonId,
    courseOnly,
    needsLesson,
    courses,
    course,
    chapters,
    lessons,
    lessonOptions,
    chosen,
    target,
    setQuizType(type: CourseQuizType) {
      setQuizType(type)
      setLessonId('')
    },
    setCourseId(id: string) {
      setCourseId(id)
      setChapterId('')
      setLessonId('')
    },
    setChapterId(id: string) {
      setChapterId(id)
      setLessonId('')
    },
    setLessonId,
    /** A new use starts the place over: a main course list is not every course. */
    reset() {
      setCourseId('')
      setChapterId('')
      setLessonId('')
    },
  }
}

export type QuizPlace = ReturnType<typeof useQuizPlace>
