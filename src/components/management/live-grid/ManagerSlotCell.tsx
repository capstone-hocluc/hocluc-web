import { formatDdMm, initialsOf } from '../../../lib/liveScheduleFormat'
import type { QuotaColumn, SlotCell } from '../../../services/liveWeekService'
import { Avatar, AvatarFallback, AvatarImage } from '../../tailgrids/core/avatar'
import Button from '../../console/button'
import { X } from '../../console/icons'

interface Props {
  cell: SlotCell
  quota: QuotaColumn
  editable: boolean
  busy: boolean
  onAssign: () => void
  onRemove: (classId: string) => void
}

export default function ManagerSlotCell({
  cell,
  quota,
  editable,
  busy,
  onAssign,
  onRemove,
}: Props) {
  const teacher = quota.teachers.find((item) => item.teacherId === cell.teacherId)
  const name = cell.teacherName || teacher?.name
  const classId = cell.classId
  const timeLabel = `${cell.startTime.slice(0, 5)} ngày ${formatDdMm(cell.date)}`
  const canAssign =
    editable &&
    cell.state === 'FREE' &&
    quota.teachers.some((item) => item.claimed < item.weeklySessions)
  return (
    <div className="flex min-h-14 flex-col items-start gap-1.5 text-sm">
      <span className="text-text-secondary">{cell.durationMinutes} phút</span>
      {classId || cell.state === 'TAKEN' || cell.state === 'MINE' ? (
        <div className="flex w-full items-center gap-1.5">
          <Avatar size="sm" className="size-6 shrink-0" aria-hidden="true">
            {teacher?.avatarUrl && <AvatarImage src={teacher.avatarUrl} alt="" />}
            <AvatarFallback className="text-sm">{initialsOf(name)}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1 break-words">{name || 'Đã giao'}</span>
          {editable && classId && (
            <Button
              size="icon"
              appearance="ghost"
              variant="danger"
              className="size-7 shrink-0"
              aria-label={`Bỏ ca ${timeLabel} của ${name || 'giảng viên'}`}
              disabled={busy}
              onClick={() => onRemove(classId)}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          )}
        </div>
      ) : (
        <>
          <span className="text-text-secondary">
            {cell.state === 'PAST_LEAD' ? 'Quá hạn' : 'Trống'}
          </span>
          {canAssign && (
            <Button
              size="sm"
              appearance="outline"
              className="text-sm"
              aria-label={`Giao ca ${timeLabel}`}
              disabled={busy}
              onClick={onAssign}
            >
              Giao
            </Button>
          )}
        </>
      )}
    </div>
  )
}
