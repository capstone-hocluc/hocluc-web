import { useMemo } from 'react'
import { useLiveStrip } from './useLiveStrip'
import { getLiveClassesInRange } from '../services/liveClassService'
import { addLocalDays, localDateTimeToInstant, localToday } from '../lib/scheduling'

/** Every class the student can attend from today to 7 days ahead: the same window the schedule page uses. */
export function useStudentLiveStrip(page: string) {
  const range = useMemo(() => {
    const today = localToday()
    return {
      from: localDateTimeToInstant(today, 0, 0),
      to: localDateTimeToInstant(addLocalDays(today, 7), 23, 59),
    }
  }, [])
  return useLiveStrip(`${page}:${range.from}:${range.to}`, () => getLiveClassesInRange(range))
}
