import type { RegisteredSlot } from '../../services/availabilityRegistrationService'

export const clockMinutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))
export const minuteClock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

/** Keep a day's free time continuous when a new selection touches or overlaps it. */
export function mergeAvailabilitySlots(slots: RegisteredSlot[]): RegisteredSlot[] {
  const sorted = slots.map(slot => ({ ...slot, startTime: slot.startTime.slice(0, 5), endTime: slot.endTime.slice(0, 5) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
  const merged: RegisteredSlot[] = []
  for (const slot of sorted) {
    const previous = merged.at(-1)
    if (previous?.date === slot.date && slot.startTime <= previous.endTime) {
      if (slot.endTime > previous.endTime) previous.endTime = slot.endTime
    } else merged.push({ ...slot })
  }
  return merged
}
