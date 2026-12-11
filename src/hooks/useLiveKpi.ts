import { useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import { getMainCourses, type Course } from '../services/courseService'
import { getManagerLiveKpi } from '../services/liveQuotaService'
import type { DateRange } from '../components/console/date-range-field'
import { addLocalDays, localToday, startOfLocalWeek } from '../lib/scheduling'

async function loadMainCourses(): Promise<Course[]> {
  const res = await getMainCourses()
  return res.data ?? []
}

function currentWeekRange(): DateRange {
  const monday = startOfLocalWeek(localToday())
  return { from: monday, to: addLocalDays(monday, 6) }
}

/** The manager's KPI report over a date range, defaulting to the current Monday–Sunday. */
export function useLiveKpi() {
  const [range, setRange] = useState<DateRange>(currentWeekRange)
  const [courseFilter, setCourseFilter] = useState('')

  const coursesResource = useScheduleResource('live-kpi-courses', loadMainCourses)
  const kpiResource = useScheduleResource(
    range.from && range.to ? `live-kpi:${range.from}:${range.to}:${courseFilter || 'all'}` : null,
    () => getManagerLiveKpi({ from: range.from, to: range.to, ...(courseFilter ? { courseId: courseFilter } : {}) })
  )

  return {
    range,
    setRange,
    thisWeek: () => setRange(currentWeekRange()),
    courses: coursesResource.data ?? [],
    coursesLoading: coursesResource.status === 'loading',
    courseFilter,
    setCourseFilter,
    kpi: kpiResource.data,
    status: kpiResource.status,
    errorMessage: kpiResource.errorMessage,
    reload: kpiResource.reload,
  }
}
