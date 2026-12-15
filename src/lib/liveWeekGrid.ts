import { addLocalDays } from './scheduling'
import type { GridQuota, SlotCell } from '../services/liveWeekService'

export function quotaLabel(quota: GridQuota) {
  return `${quota.subjectName} · ${quota.courseTitle}`
}

export function weekDates(weekStart: string) {
  return Array.from({ length: 7 }, (_, index) => addLocalDays(weekStart, index))
}

export function slotRows(cells: SlotCell[]) {
  const rows = new Map<string, Map<string, SlotCell[]>>()
  for (const cell of cells) {
    const time = cell.startTime.slice(0, 5)
    const days = rows.get(time) ?? new Map<string, SlotCell[]>()
    const slots = days.get(cell.date) ?? []
    slots.push(cell)
    days.set(cell.date, slots)
    rows.set(time, days)
  }
  return [...rows].sort(([first], [second]) => first.localeCompare(second))
}
