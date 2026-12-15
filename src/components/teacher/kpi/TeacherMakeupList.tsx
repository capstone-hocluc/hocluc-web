import Button from '../../console/button'
import Status from '../../console/status'
import type { TeacherPendingMakeup } from '../../../services/liveQuotaService'
import {
  dateKeyOfInstant,
  formatClockFromInstant,
  formatDdMmYyyy,
} from '../../../lib/liveScheduleFormat'

interface Props {
  makeups: TeacherPendingMakeup[]
  onBook: (liveClassId: string) => void
}

function dueText(makeup: TeacherPendingMakeup) {
  if (!makeup.makeupDueAt) return 'Chưa có hạn'
  return `Hạn ${formatClockFromInstant(makeup.makeupDueAt)} ${formatDdMmYyyy(dateKeyOfInstant(makeup.makeupDueAt))}`
}

/** The absent and late-cancelled classes that still owe a make-up. */
export default function TeacherMakeupList({ makeups, onBook }: Props) {
  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <div className="border-b border-card-border px-5 py-4">
        <h2 className="text-lg leading-7 font-medium text-text-primary">Buổi bù chờ đặt</h2>
      </div>
      {makeups.length === 0 ? (
        <p className="px-5 py-6 text-sm text-text-tertiary">Bạn không còn buổi bù nào phải đặt.</p>
      ) : (
        <ul className="divide-y divide-card-border">
          {makeups.map((makeup) => (
            <li key={makeup.liveClassId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-medium text-text-primary">{makeup.title}</span>
                <span className="text-sm text-text-tertiary">{dueText(makeup)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2.5">
                {makeup.overdue && <Status tone="danger">Quá hạn</Status>}
                <Button size="sm" appearance="outline" onClick={() => onBook(makeup.liveClassId)}>
                  Đặt buổi bù
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
