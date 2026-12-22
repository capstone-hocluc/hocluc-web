import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { dateKeyOfInstant, formatClockFromInstant, formatDdMm, holdsLiveSeat,
  liveClassStatusLabel, shortDayLabel } from '../../../lib/liveScheduleFormat'

export function toneFor(item: ConsoleLiveClass) {
  if (item.status === 'CANCELLED') return 'cancelled'
  if (item.status === 'COMPLETED') return holdsLiveSeat(item) ? 'completed' : 'unbooked'
  if (item.status === 'TEACHER_ABSENT') return 'absent'
  if (item.status === 'LIVE') return 'live'
  return holdsLiveSeat(item) ? 'booked' : 'unbooked'
}

export function classStatus(item: ConsoleLiveClass) {
  if (item.status !== 'SCHEDULED') return liveClassStatusLabel(item.status)
  return holdsLiveSeat(item) ? 'Đã đăng ký' : 'Chưa đăng ký'
}

export function startLabel(start: string) {
  const date = dateKeyOfInstant(start)
  return `${formatClockFromInstant(start)} · ${shortDayLabel(date)} ${formatDdMm(date)}`
}

export function durationLabel(item: ConsoleLiveClass) {
  const seconds = Math.round((Date.parse(item.endTime) - Date.parse(item.startTime)) / 1000)
  if (!(seconds > 0)) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  const hours = Math.floor(seconds / 3600)
  return (hours ? hours + ':' : '') + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60)
}
