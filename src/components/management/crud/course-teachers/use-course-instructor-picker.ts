import { useEffect, useState } from 'react'
import { useInfiniteList } from '../../../../hooks/useInfiniteList'
import type { CourseAdminInstructor } from '../../../../services/courseAdminService'
import { getUsers } from '../../../../services/userService'

export function useCourseInstructorPicker(instructors: CourseAdminInstructor[]) {
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const search = query.trim()

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(search), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const list = useInfiniteList(debouncedQuery, (page) =>
    getUsers({ role: 'TEACHER', status: 'ACTIVE', query: debouncedQuery, page, size: 20 })
  )
  const assigned = new Set(instructors.map((teacher) => teacher.instructorId))
  const available = new Map(
    list.content
      .filter((teacher) => !assigned.has(teacher.id))
      .map((teacher) => [teacher.id, teacher])
  )

  return {
    ...list,
    query,
    setQuery,
    available: [...available.values()],
    searching: search !== debouncedQuery,
  }
}
