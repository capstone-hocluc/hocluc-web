import { useEffect, useState } from 'react'
import { getFeaturedTeachers, type FeaturedTeacher } from '../../services/teacherService'

export type FeaturedTeachersStatus = 'loading' | 'ready' | 'error'

export function useFeaturedTeachers() {
  const [teachers, setTeachers] = useState<FeaturedTeacher[]>([])
  const [status, setStatus] = useState<FeaturedTeachersStatus>('loading')

  useEffect(() => {
    let cancelled = false
    getFeaturedTeachers()
      .then((response) => {
        if (cancelled) return
        setTeachers(Array.isArray(response.data) ? response.data : [])
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { teachers, status }
}
