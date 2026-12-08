import { useState } from 'react'
import Card from '../../console/card'
import { CREDIT_UNIT } from '../../../lib/credits'
import { formatVnd } from '../crud/crud-format'
import type { RevenueGroupBy, RevenueSeriesEntry } from '../../../services/revenueService'

interface Props {
  series: RevenueSeriesEntry[]
  groupBy: RevenueGroupBy
}

/** Round the scale up to 1 / 2 / 2.5 / 5 × 10^k and pick a step count that keeps every gridline round. */
function niceScale(value: number): { max: number; steps: number } {
  if (value <= 0) return { max: 1, steps: 5 }
  const power = 10 ** Math.floor(Math.log10(value))
  const fraction = value / power
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10
  return { max: nice * power, steps: nice === 2 ? 4 : 5 }
}

function compactVnd(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ`
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`
  return String(Math.round(value))
}

function entryLabel(entry: RevenueSeriesEntry, groupBy: RevenueGroupBy, spansYears: boolean): string {
  const [year, month, day] = entry.date.split('-')
  if (groupBy === 'MONTH') return spansYears ? `${Number(month)}/${year.slice(2)}` : `T${Number(month)}`
  return `${day}/${month}`
}

function fullLabel(entry: RevenueSeriesEntry, groupBy: RevenueGroupBy): string {
  const [year, month, day] = entry.date.split('-')
  return groupBy === 'MONTH' ? `Tháng ${Number(month)}/${year}` : `${day}/${month}/${year}`
}

export default function RevenueChart({ series, groupBy }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const { max, steps } = niceScale(Math.max(...series.map((entry) => entry.revenue), 0))
  const labelStep = Math.max(1, Math.ceil(series.length / 10))
  const spansYears = series.length > 0 && series[0].date.slice(0, 4) !== series[series.length - 1].date.slice(0, 4)
  const ticks = Array.from({ length: steps + 1 }, (_, index) => (steps - index) / steps)

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5 text-sm text-text-secondary">
          <span className="inline-flex items-center gap-2">
            <span className="size-3 rounded-sm bg-brand-500" aria-hidden />
            Khóa học
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-3 rounded-sm bg-warning-500" aria-hidden />
            Gói {CREDIT_UNIT}
          </span>
        </div>
      </div>
      <div className="flex gap-3">
        <div className="flex h-64 w-14 shrink-0 flex-col justify-between text-right text-sm text-text-tertiary" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
              {compactVnd(max * tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-64">
            {ticks.map((tick) => (
              <div
                key={tick}
                aria-hidden
                className="absolute inset-x-0 border-t border-card-border"
                style={{ top: `${(1 - tick) * 100}%` }}
              />
            ))}
            <div className="relative flex h-full items-end gap-px">
              {series.map((entry, index) => {
                const courseHeight = (entry.courseRevenue / max) * 100
                const packHeight = (entry.packRevenue / max) * 100
                const label = fullLabel(entry, groupBy)
                const tooltipAlign =
                  index <= 1 ? 'left-0' : index >= series.length - 2 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                return (
                  <div key={entry.date} className="relative h-full min-w-0 flex-1">
                    <button
                      type="button"
                      className="flex h-full w-full cursor-pointer flex-col justify-end outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      aria-label={`${label}: doanh thu ${formatVnd(entry.revenue)}, khóa học ${formatVnd(entry.courseRevenue)}, gói ${CREDIT_UNIT} ${formatVnd(entry.packRevenue)}, ${entry.orders} đơn`}
                      onMouseEnter={() => setActive(index)}
                      onMouseLeave={() => setActive(null)}
                      onFocus={() => setActive(index)}
                      onBlur={() => setActive(null)}
                    >
                      {packHeight > 0 && (
                        <span
                          className={`w-full bg-warning-500 ${courseHeight === 0 ? 'rounded-t-sm' : ''}`}
                          style={{ height: `${packHeight}%` }}
                        />
                      )}
                      {courseHeight > 0 && (
                        <span
                          className={`w-full bg-brand-500 ${packHeight === 0 ? 'rounded-t-sm' : ''}`}
                          style={{ height: `${courseHeight}%` }}
                        />
                      )}
                    </button>
                    {active === index && (
                      <div
                        role="status"
                        className={`absolute bottom-full z-10 mb-2 w-52 rounded-lg border border-card-border bg-card-background p-3 shadow-lg ${tooltipAlign}`}
                      >
                        <p className="text-sm font-semibold text-text-primary">{label}</p>
                        <dl className="mt-2 flex flex-col gap-1 text-sm text-text-secondary">
                          <div className="flex justify-between gap-3">
                            <dt>Doanh thu</dt>
                            <dd className="font-medium text-text-primary">{formatVnd(entry.revenue)}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Khóa học</dt>
                            <dd>{formatVnd(entry.courseRevenue)}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Gói {CREDIT_UNIT}</dt>
                            <dd>{formatVnd(entry.packRevenue)}</dd>
                          </div>
                          <div className="flex justify-between gap-3">
                            <dt>Số đơn</dt>
                            <dd>{entry.orders}</dd>
                          </div>
                        </dl>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
          <div className="mt-2 flex gap-px" aria-hidden>
            {series.map((entry, index) => (
              <span key={entry.date} className="min-w-0 flex-1 text-center text-sm whitespace-nowrap text-text-tertiary">
                {index % labelStep === 0 ? entryLabel(entry, groupBy, spansYears) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  )
}