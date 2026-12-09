import { useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import { getTeacherLiveKpi } from '../services/liveQuotaService'
import { addLocalDays, localToday, startOfLocalWeek } from '../lib/scheduling'

/** The teacher's KPI for one week; `week` is any date inside it. */
export function useTeacherKpi() {
  const [week, setWeek] = useState(() => startOfLocalWeek(localToday()))
  const kpiResource = useScheduleResource(`teacher-kpi:${week}`, () => getTeacherLiveKpi(week))

  return {
    week,
    kpi: kpiResource.data,
    status: kpiResource.status,
    errorMessage: kpiResource.errorMessage,
    reload: kpiResource.reload,
    isCurrentWeek: week === startOfLocalWeek(localToday()),
    goPrevWeek: () => setWeek(addLocalDays(week, -7)),
    goNextWeek: () => setWeek(addLocalDays(week, 7)),
    goThisWeek: () => setWeek(startOfLocalWeek(localToday())),
  }
}
