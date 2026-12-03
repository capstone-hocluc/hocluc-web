import { useState } from 'react'
import { usePageResource } from '../../../hooks/usePageResource'
import type { CourseQuizType } from '../../../lib/quiz-types'
import { getQuizChapterLessons, getQuizCourseChapters, getQuizCourses } from '../../../services/quizCourseService'
import { getResourceErrorMessage } from './quiz-form-errors'

const FAILED = ['error', 'forbidden', 'not-found']

/**
 * Where a new course quiz goes: its type, then a course, a chapter and (except for a chapter quiz) a lesson.
 * A choice that no longer fits its parent is dropped.
 */
export function useQuizTarget() {
  const [type, setType] = useState<CourseQuizType>('QUICK')
  const [courseId, setCourseId] = useState('')
  const [chapterId, setChapterId] = useState('')
  const [lessonId, setLessonId] = useState('')

  const courses = usePageResource(() => getQuizCourses(), [])
  const courseDetail = usePageResource(
    () => courseId ? getQuizCourseChapters(courseId) : Promise.resolve(null), [courseId])
  const activeCourse = courseDetail.status === 'ready' && courseDetail.data?.id === courseId ? courseDetail.data : null

  const courseOptions = (courses.data ?? []).map((item) => ({ id: item.id, label: item.title }))
  const chapters = activeCourse?.chapters ?? []
  const effectiveChapterId = chapters.some((chapter) => chapter.id === chapterId) ? chapterId : ''
  const needsLesson = type !== 'CHAPTER'
  const chapterLessons = usePageResource(() => needsLesson && effectiveChapterId
    ? getQuizChapterLessons(effectiveChapterId) : Promise.resolve(null), [needsLesson, effectiveChapterId])
  const lessons = chapterLessons.status === 'ready' && chapterLessons.data?.chapterId === effectiveChapterId ? chapterLessons.data.lessons : []
  const effectiveLessonId = lessons.some((lesson) => lesson.id === lessonId) ? lessonId : ''

  return {
    type,
    needsLesson,
    complete: Boolean(courseId && effectiveChapterId && (!needsLesson || effectiveLessonId)),
    /** The part of the create request that says where the quiz goes. */
    target: needsLesson ? { lessonId: effectiveLessonId } : { chapterId: effectiveChapterId },
    course: {
      id: courseId,
      options: courseOptions,
      loading: courses.status === 'loading',
      failed: FAILED.includes(courses.status),
      error: getResourceErrorMessage(courses.status, courses.errorMessage, 'danh sách khóa học'),
      empty: courses.status === 'ready' && (courses.data?.length ?? 0) === 0,
      reload: courses.reload,
    },
    chapter: {
      id: effectiveChapterId,
      options: chapters.map((chapter) => ({ id: chapter.id, label: chapter.title })),
      loading: Boolean(courseId && !activeCourse && !FAILED.includes(courseDetail.status)),
      failed: Boolean(courseId && FAILED.includes(courseDetail.status)),
      error: getResourceErrorMessage(courseDetail.status, courseDetail.errorMessage, 'chương'),
      reload: courseDetail.reload,
    },
    lesson: {
      id: effectiveLessonId,
      options: lessons.map((lesson) => ({ id: lesson.id, label: lesson.title })),
      loading: Boolean(effectiveChapterId && chapterLessons.data?.chapterId !== effectiveChapterId && !FAILED.includes(chapterLessons.status)),
      failed: Boolean(effectiveChapterId && FAILED.includes(chapterLessons.status)),
      error: getResourceErrorMessage(chapterLessons.status, chapterLessons.errorMessage, 'bài học'),
      reload: chapterLessons.reload,
    },
    chooseType: (next: CourseQuizType) => {
      setType(next)
      if (next === 'CHAPTER') setLessonId('')
    },
    chooseCourse: (id: string | null) => { setCourseId(id ?? ''); setChapterId(''); setLessonId('') },
    chooseChapter: (id: string | null) => { setChapterId(id ?? ''); setLessonId('') },
    chooseLesson: (id: string | null) => setLessonId(id ?? ''),
  }
}
