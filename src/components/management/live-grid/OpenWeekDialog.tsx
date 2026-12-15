import { useOpenLiveWeek } from '../../../hooks/useOpenLiveWeek'
import { formatClockAndDayMonth, formatDdMm, formatDdMmYyyy } from '../../../lib/liveScheduleFormat'
import { Skeleton } from '../../tailgrids/core/skeleton'
import Button from '../../console/button'
import DateField from '../../console/date-field'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import SelectField from '../../console/select-field'

interface Props {
  busy: boolean
  error: string
  onClose: () => void
  onOpen: (weekStart: string) => void
}

export default function OpenWeekDialog({ busy, error, onClose, onOpen }: Props) {
  const { options, legacy, weekStart, canOpen, changeWeek, minDate, unavailableDate } = useOpenLiveWeek()

  return (
    <ConsoleDialog
      open
      title="Mở tuần"
      onClose={onClose}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button onClick={() => onOpen(weekStart)} disabled={busy || !canOpen}>
            {busy ? 'Đang mở…' : 'Mở tuần'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && (
          <Notice className="border-card-border bg-card-background" tone="danger">
            {error}
          </Notice>
        )}
        {options.status === 'loading' ? (
          <div role="status" aria-label="Đang tải tuần có thể mở" className="space-y-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <ScheduleResourceState
            status={options.status}
            errorMessage={options.errorMessage}
            onRetry={options.reload}
            empty={options.data?.length === 0}
            emptyMessage="Không có tuần nào có thể mở."
          >
            {legacy ? (
              <DateField
                label="Ngày thứ Hai"
                value={weekStart}
                onChange={changeWeek}
                min={minDate}
                isDateUnavailable={unavailableDate}
                disabled={busy}
                invalid={Boolean(weekStart) && !canOpen}
                required
              />
            ) : (
              <div className="space-y-2">
                <label htmlFor="open-week-start" className="text-sm font-medium text-text-primary">Tuần dạy</label>
                <SelectField
                  id="open-week-start"
                  ariaLabel="Tuần dạy"
                  value={weekStart}
                  onChange={changeWeek}
                  disabled={busy}
                  triggerClassName="h-auto min-h-10 py-2"
                  valueClassName="overflow-visible whitespace-normal"
                  options={(options.data ?? []).map((week) => ({
                    id: week.weekStart,
                    label: `${formatDdMm(week.weekStart)} – ${formatDdMmYyyy(week.weekEnd)} · Nhận ca đến ${formatClockAndDayMonth(week.claimDeadline)}`,
                  }))}
                />
              </div>
            )}
          </ScheduleResourceState>
        )}
      </div>
    </ConsoleDialog>
  )
}
