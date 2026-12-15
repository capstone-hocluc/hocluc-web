import Button from '../button'
import Notice from '../notice'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { dateKeyOfInstant, formatDdMm, formatTimeRangeFromInstants, fullDayLabel } from '../../../lib/liveScheduleFormat'

/** Shown over an empty week: when the next class is, with a jump to its week. */
export default function NextClassNotice({
  liveClass,
  onOpenWeek,
}: {
  liveClass: ConsoleLiveClass
  onOpenWeek: (dateKey: string) => void
}) {
  const dateKey = dateKeyOfInstant(liveClass.startTime)
  const teacher = liveClass.teacherName || liveClass.instructorName

  return (
    <Notice tone="info">
      <span className="min-w-0 flex-1">
        Buổi kế tiếp: {fullDayLabel(dateKey)} {formatDdMm(dateKey)},{' '}
        {formatTimeRangeFromInstants(liveClass.startTime, liveClass.endTime)}
        {teacher ? ` · ${teacher}` : ''}
      </span>
      <Button size="sm" appearance="outline" onClick={() => onOpenWeek(dateKey)}>
        Xem tuần
      </Button>
    </Notice>
  )
}
