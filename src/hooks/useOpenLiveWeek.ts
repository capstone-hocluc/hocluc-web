import { useState } from 'react'
import { dayOfWeekFromDateKey } from '../lib/liveScheduleFormat'
import { addLocalDays, localToday, startOfLocalWeek } from '../lib/scheduling'
import { liveGridError, managerWeeksApi } from '../services/liveWeekService'
import { useScheduleResource } from './useScheduleResource'

export function useOpenLiveWeek() {
  const options = useScheduleResource('live-weeks-openable', managerWeeksApi.listOpenable, liveGridError)
  const [today] = useState(localToday)
  const [legacyDate, setLegacyDate] = useState(() => addLocalDays(startOfLocalWeek(today), 7))
  const [selected, setSelected] = useState('')
  const legacy = options.status === 'ready' && options.data === null
  const week = options.data?.find((option) => option.weekStart === selected) ?? options.data?.[0]
  const weekStart = legacy ? legacyDate : week?.weekStart ?? ''
  const canOpen = legacy ? legacyDate > today && dayOfWeekFromDateKey(legacyDate) === 'MONDAY' : Boolean(week)

  return {
    options, legacy, weekStart, canOpen,
    changeWeek: legacy ? setLegacyDate : setSelected,
    minDate: addLocalDays(today, 1),
    unavailableDate: (date: string) => dayOfWeekFromDateKey(date) !== 'MONDAY',
  }
}
