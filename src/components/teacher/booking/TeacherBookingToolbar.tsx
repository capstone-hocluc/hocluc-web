import { formatClockAndDayMonth } from '../../../lib/liveScheduleFormat'
import type { WeekSummary } from '../../../services/liveWeekService'
import { FilterToolbar } from '../../console/filter-toolbar'
import WeekSelect from '../../console/live-grid/WeekSelect'
import Status from '../../console/status'

interface Props {
  weeks: WeekSummary[]
  week?: WeekSummary
  value: string
  onChange: (value: string) => void
  onReload: () => void
  disabled: boolean
}

/** One row: pick the week, reload it, and read whether it still takes claims and until when. */
export default function TeacherBookingToolbar({
  weeks,
  week,
  value,
  onChange,
  onReload,
  disabled,
}: Props) {
  const open = week?.status === 'OPEN'
  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <FilterToolbar className="border-b-0">
        <WeekSelect
          weeks={weeks}
          value={value}
          onChange={onChange}
          onReload={onReload}
          disabled={disabled}
        />
        {week && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Status tone={open ? 'info' : 'success'}>
              {open ? 'Đang nhận ca' : 'Đã công bố'}
            </Status>
            {open && (
              <span className="text-text-secondary">
                Nhận ca đến {formatClockAndDayMonth(week.autoPublishAt)}
              </span>
            )}
          </div>
        )}
      </FilterToolbar>
    </section>
  )
}
