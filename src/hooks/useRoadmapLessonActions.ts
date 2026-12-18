import { useEffect, useState } from 'react'
import { getCourseStudy, type CourseStudyLesson } from '../services/courseService'

export function useRoadmapLessonActions(courseId: string | null | undefined) {
  const [lessons, setLessons] = useState<Map<string, CourseStudyLesson>>(new Map())
  useEffect(() => {
    let active = true
    setLessons(new Map())
    if (courseId) {
      getCourseStudy(courseId).then(study => {
        if (!active) return
        const entries = study.phases.flatMap(phase => phase.sections.flatMap(section =>
          section.chapters.flatMap(chapter => chapter.lessons.map(lesson => [lesson.id, lesson] as const))))
        setLessons(new Map(entries))
      }).catch(() => { /* The roadmap remains usable if study details are unavailable. */ })
    }
    return () => { active = false }
  }, [courseId])
  return lessons
}
