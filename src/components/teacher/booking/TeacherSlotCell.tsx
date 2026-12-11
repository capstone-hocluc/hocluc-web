import { cn } from '../../../lib/cn'
import { formatDdMm } from '../../../lib/liveScheduleFormat'
import type { SlotCell } from '../../../services/liveWeekService'
import Button from '../../console/button'

interface Props {
  cell: SlotCell
  canClaim: boolean
  canRelease: boolean
  busy: boolean
  onClaim: () => void
  onRelease: (classId: string) => void
}

export default function TeacherSlotCell({
  cell,
  canClaim,
  canRelease,
  busy,
  onClaim,
  onRelease,
}: Props) {
  const mine = cell.mine || cell.state === 'MINE'
  const classId = cell.classId
  const timeLabel = `${cell.startTime.slice(0, 5)} ngày ${formatDdMm(cell.date)}`

  return (
    <div
      className={cn(
        'flex min-h-15 flex-col items-start gap-1.5 rounded-md p-1.5 text-sm',
        mine && 'bg-badge-blue-background text-text-primary',
        !mine && cell.state === 'TAKEN' && 'bg-background-gray-secondary text-text-secondary'
      )}
    >
      <span className="text-text-secondary">{cell.durationMinutes} phút</span>
      {mine ? (
        <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
          <span className="font-medium">Đã nhận</span>
          {canRelease && classId && (
            <Button
              size="sm"
              appearance="outline"
              variant="danger"
              className="text-sm"
              aria-label={`Bỏ ca ${timeLabel}`}
              disabled={busy}
              onClick={() => onRelease(classId)}
            >
              Bỏ
            </Button>
          )}
        </div>
      ) : cell.state === 'TAKEN' ? (
        <span className="break-words">{cell.teacherName || 'Đã có người nhận'}</span>
      ) : (
        <Button
          size="sm"
          appearance="outline"
          className="text-sm"
          aria-label={cell.state === 'PAST_LEAD' ? undefined : `Nhận ca ${timeLabel}`}
          disabled={!canClaim || busy || cell.state !== 'FREE'}
          onClick={onClaim}
        >
          {cell.state === 'PAST_LEAD' ? 'Quá hạn' : 'Nhận'}
        </Button>
      )}
    </div>
  )
}
