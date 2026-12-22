import Status from '../console/status'
import {
  dateKeyOfInstant,
  formatDdMm,
  formatTimeRangeFromInstants,
  relativeDayLabel,
} from '../../lib/liveScheduleFormat'
import type { ConsoleLiveClass } from '../../services/liveClassService'

interface TeacherUpcomingClassRowProps {
  liveClass: ConsoleLiveClass
  today: string
  /** The class the teacher teaches next: marked "Đang dạy" or "Buổi tiếp theo". */
  next: boolean
}

export default function TeacherUpcomingClassRow({ liveClass, today, next }: TeacherUpcomingClassRowProps) {
  const day = dateKeyOfInstant(liveClass.startTime)
  const live = liveClass.status === 'LIVE'
  const seats = liveClass.bookedCount ?? liveClass.admittedCount ?? 0

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-card-border p-3.5">
      <div className="w-36 shrink-0">
        <p className="text-sm font-medium text-text-primary">
          {relativeDayLabel(day, today)}, {formatDdMm(day)}
        </p>
        <p className="text-xs text-text-tertiary">
          {formatTimeRangeFromInstants(liveClass.startTime, liveClass.endTime)}
        </p>
      </div>
      <p className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary">{liveClass.title}</p>
      <span className="text-xs text-text-secondary">{seats} học viên đã giữ chỗ</span>
      {next && <Status tone={live ? 'success' : 'info'}>{live ? 'Đang dạy' : 'Buổi tiếp theo'}</Status>}
    </li>
  )
}
