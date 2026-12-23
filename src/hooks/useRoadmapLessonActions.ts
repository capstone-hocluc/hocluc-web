import { usePageResource } from './usePageResource'
import { getCourseExams, getCourseStudy, type CourseStudy, type CourseStudyLesson } from '../services/courseService'
import { getErrorMessage } from '../lib/errors'

async function loadRoadmapStudy(courseId: string) {
  const root = await getCourseStudy(courseId)
  const studies: CourseStudy[] = [root]
  const failures: string[] = []
  try {
    const exams = await getCourseExams(courseId)
    root.exams = [...new Map([...(root.exams ?? []), ...exams].map(exam => [exam.id, exam])).values()]
  } catch (error) { failures.push(getErrorMessage(error)) }
  const seen = new Set([courseId])
  let pending = [root]
  while (pending.length) {
    const ids: string[] = []
    for (const study of pending) for (const phase of study.phases) for (const gift of phase.gifts ?? []) {
      if (!seen.has(gift.courseId)) { seen.add(gift.courseId); ids.push(gift.courseId) }
    }
    pending = []
    for (let index = 0; index < ids.length; index += 4) {
      await Promise.all(ids.slice(index, index + 4).map(async id => {
        try {
          const study = await getCourseStudy(id)
          studies.push(study)
          pending.push(study)
        } catch (error) { failures.push(getErrorMessage(error)) }
      }))
    }
  }
  const lessons = new Map<string, CourseStudyLesson>()
  for (const study of studies) for (const phase of study.phases) for (const section of phase.sections) {
    for (const chapter of section.chapters) for (const lesson of chapter.lessons) lessons.set(lesson.id, lesson)
  }
  return { courseId, studies, lessons, failures }
}

export function useRoadmapLessonActions(courseId: string | null | undefined) {
  const resource = usePageResource(() => courseId ? loadRoadmapStudy(courseId) : Promise.resolve(null), [courseId])
  const data = resource.data?.courseId === courseId ? resource.data : null
  return { data, status: resource.status, reload: resource.reload }
}
