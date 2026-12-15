import { QUARTER_HOUR_CLOCKS, nextOfferedClock } from '../../console/schedule/clock-options'
import { dateKeyOfInstant, formatClockFromInstant, formatDdMmYyyy } from '../../../lib/liveScheduleFormat'
import { addLocalDays } from '../../../lib/scheduling'

export interface BookingStartSuggestion {
  /** The earliest instant the backend accepts, in epoch milliseconds. */
  earliestMs: number
  /** The earliest instant spelled out, whatever the clock select can offer. */
  earliestText: string
  /** The suggested date and clock: the first values the controls offer at or after the earliest. */
  dateKey: string
  clock: string
}

/**
 * The booking form's default. The clock select only offers quarter hours, so the earliest instant is
 * rounded up to the next one it has; past its last value the suggestion moves to the next day.
 */
export function suggestBookingStart(bookingLeadDays: number, nowMs: number): BookingStartSuggestion {
  // Rounded up to the minute: the clock shows minutes, so a truncated one would land before the earliest.
  const earliestMs = Math.ceil((nowMs + bookingLeadDays * 86_400_000) / 60_000) * 60_000
  const iso = new Date(earliestMs).toISOString()
  const earliestDateKey = dateKeyOfInstant(iso)
  const earliestClock = formatClockFromInstant(iso)
  const offered = nextOfferedClock(earliestClock)
  return {
    earliestMs,
    earliestText: `${formatDdMmYyyy(earliestDateKey)} ${earliestClock}`,
    dateKey: offered ? earliestDateKey : addLocalDays(earliestDateKey, 1),
    clock: offered ?? QUARTER_HOUR_CLOCKS[0],
  }
}
