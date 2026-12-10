import { useMemo, useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import { getMyBusySlots } from '../services/liveQuotaService'
import { addLocalDays, localDateTimeToInstant, localToday, startOfLocalWeek } from '../lib/scheduling'

/**
 * The week of busy slots the teacher books around. The API takes at most 31 days; a week is well
 * inside that. `quotaId` null means the shares are not known yet, so nothing is asked for.
 */
export function useTeacherBookingWeek(quotaId?: string | null) {
  const [anchorDate, setAnchorDate] = useState(localToday)
  const weekStart = startOfLocalWeek(anchorDate)

  const range = useMemo(
    () => ({
      from: localDateTimeToInstant(weekStart, 0, 0),
      to: localDateTimeToInstant(addLocalDays(weekStart, 7), 0, 0),
    }),
    [weekStart]
  )

  // Without a quota the API returns only the teacher's own classes, never the course's other ones.
  const busyResource = useScheduleResource(
    quotaId === null ? null : `teacher-busy-week:${weekStart}:${quotaId || 'all'}`,
    () => getMyBusySlots({ ...range, quotaId: quotaId || undefined })
  )

  return {
    weekStart,
    slots: busyResource.data ?? [],
    status: busyResource.status,
    errorMessage: busyResource.errorMessage,
    reload: busyResource.reload,
    goPrevWeek: () => setAnchorDate(addLocalDays(weekStart, -7)),
    goNextWeek: () => setAnchorDate(addLocalDays(weekStart, 7)),
    goThisWeek: () => setAnchorDate(localToday()),
  }
}
