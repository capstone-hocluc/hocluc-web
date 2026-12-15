import { formatDdMm, formatDdMmYyyy } from '../../../lib/liveScheduleFormat'
import type { WeekSummary } from '../../../services/liveWeekService'
import Button from '../button'
import { RefreshCw } from '../icons'
import SelectField from '../select-field'

interface Props {
  weeks: WeekSummary[]
  value: string
  onChange: (value: string) => void
  onReload: () => void
  disabled: boolean
}

export default function WeekSelect({ weeks, value, onChange, onReload, disabled }: Props) {
  return (
    <div className="flex max-w-full items-center gap-2">
      {weeks.length > 0 && (
        <SelectField
          ariaLabel="Tuần dạy"
          className="w-64"
          options={weeks.map((week) => ({
            id: week.weekStart,
            label: `${formatDdMm(week.weekStart)} – ${formatDdMmYyyy(week.weekEnd)}`,
          }))}
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      )}
      <Button
        size="icon"
        appearance="outline"
        className="size-10 shrink-0"
        aria-label="Tải lại tuần dạy"
        title="Tải lại tuần dạy"
        disabled={disabled}
        onClick={onReload}
      >
        <RefreshCw size={16} aria-hidden="true" />
      </Button>
    </div>
  )
}
