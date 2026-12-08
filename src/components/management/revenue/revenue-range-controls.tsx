import Button from '../../console/button'
import DateRangeField from '../../console/date-range-field'
import { ConsoleSubTabsList, ConsoleSubTabsTrigger, ConsoleTabs } from '../../console/tabs'
import type { RevenueGroupBy } from '../../../services/revenueService'
import type { RevenuePreset, RevenueRange } from '../../../hooks/useRevenueReport'

const PRESETS: Array<{ id: Exclude<RevenuePreset, 'custom'>; label: string }> = [
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: 'month', label: 'Tháng này' },
  { id: 'year', label: 'Năm nay' },
]

interface Props {
  preset: RevenuePreset
  range: RevenueRange
  groupBy: RevenueGroupBy
  onPreset: (preset: Exclude<RevenuePreset, 'custom'>) => void
  onCustomRange: (range: RevenueRange) => void
  onGroupBy: (groupBy: RevenueGroupBy) => void
}

export default function RevenueRangeControls({ preset, range, groupBy, onPreset, onCustomRange, onGroupBy }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Khoảng thời gian nhanh">
        {PRESETS.map((item) => (
          <Button
            key={item.id}
            appearance={preset === item.id ? 'fill' : 'outline'}
            aria-pressed={preset === item.id}
            onClick={() => onPreset(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <DateRangeField
        label="Khoảng ngày tùy chọn"
        hideLabel
        compact
        className="w-fit"
        value={range}
        onChange={onCustomRange}
      />
      <ConsoleTabs value={groupBy} onValueChange={(value) => onGroupBy(value as RevenueGroupBy)}>
        <ConsoleSubTabsList aria-label="Cách gộp doanh thu">
          <ConsoleSubTabsTrigger value="DAY">Theo ngày</ConsoleSubTabsTrigger>
          <ConsoleSubTabsTrigger value="MONTH">Theo tháng</ConsoleSubTabsTrigger>
        </ConsoleSubTabsList>
      </ConsoleTabs>
    </div>
  )
}