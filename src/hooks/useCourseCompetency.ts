import { useEffect, useState } from 'react'
import { usePageResource } from './usePageResource'
import { getCompetencyCourses, getCourseCompetency, getGeneralCompetency } from '../services/freeExamService'

export function useCourseCompetency() {
  const courses = usePageResource(getCompetencyCourses, [])
  const [selected, setSelected] = useState(() => new URLSearchParams(window.location.search).get('courseId') || 'general')
  const courseId = selected === 'general' ? '' : selected
  const resource = usePageResource(() => courseId ? getCourseCompetency(courseId) : getGeneralCompetency(), [courseId])
  const data = resource.data && (resource.data.courseId ?? '') === courseId ? resource.data : null
  const { reload } = resource
  const status = resource.status === 'ready' && courseId && !data ? 'loading' as const : resource.status
  const changeCourse = (id: string) => {
    setSelected(id)
    resource.reload()
    const query = new URLSearchParams(window.location.search)
    if (id === 'general') query.delete('courseId')
    else query.set('courseId', id)
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query.size ? `?${query}` : ''}`)
  }
  useEffect(() => {
    const onPopState = () => {
      setSelected(new URLSearchParams(window.location.search).get('courseId') || 'general')
      reload()
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [reload])
  return { courses, courseId, ...resource, data, status, changeCourse }
}
