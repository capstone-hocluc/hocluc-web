import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getAdminCourses } from '../../../services/courseAdminService'
import { getAdminChapters } from '../../../services/chapterAdminService'
import { getAdminLessons } from '../../../services/lessonAdminService'

/** Courses, then the chosen course's chapters, then the chosen chapter's video lessons. */
export function useLessonTarget(courseId: string, chapterId: string) {
  const courses = useScheduleResource('video-attach:courses', () => getAdminCourses({ size: 100 }))
  const chapters = useScheduleResource(courseId ? `video-attach:chapters:${courseId}` : null, () =>
    getAdminChapters(courseId)
  )
  const lessons = useScheduleResource(chapterId ? `video-attach:lessons:${chapterId}` : null, () =>
    getAdminLessons(chapterId)
  )
  return {
    courses: (courses.data?.content ?? []).map((course) => ({
      id: course.id,
      label: course.title,
    })),
    chapters: [...(chapters.data ?? [])]
      .sort((a, b) => a.sequence - b.sequence)
      .map((chapter) => ({ id: chapter.id, label: chapter.title })),
    lessons: [...(lessons.data ?? [])]
      .filter((lesson) => lesson.contentType === 'VIDEO')
      .sort((a, b) => a.sequence - b.sequence),
    loading:
      courses.status === 'loading' || chapters.status === 'loading' || lessons.status === 'loading',
    error: courses.errorMessage || chapters.errorMessage || lessons.errorMessage,
  }
}
