import { useState } from 'react'
import { ApiError } from '../lib/api'
import { getErrorMessage } from '../lib/errors'
import { getRevenueReport, type RevenueGroupBy } from '../services/revenueService'
import { useScheduleResource } from './useScheduleResource'

export type RevenuePreset = '7d' | '30d' | 'month' | 'year' | 'custom'

export interface RevenueRange {
  from: string
  to: string
}

const VN_DATE = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
})

export function todayInVietnam(): string {
  return VN_DATE.format(new Date())
}

function shiftDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function presetRange(preset: Exclude<RevenuePreset, 'custom'>, today: string): RevenueRange {
  switch (preset) {
    case '7d':
      return { from: shiftDays(today, -6), to: today }
    case '30d':
      return { from: shiftDays(today, -29), to: today }
    case 'month':
      return { from: `${today.slice(0, 7)}-01`, to: today }
    case 'year':
      return { from: `${today.slice(0, 4)}-01-01`, to: today }
  }
}

/** The days of a range, both ends counted; not a number when a date of it is not one. */
function spanDays(range: RevenueRange): number {
  return Math.round((Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / 86_400_000) + 1
}

/** The backend compares with the same number of days immediately before `from`, so name that span. */
export function previousLabel(range: RevenueRange): string {
  const days = spanDays(range)
  return Number.isFinite(days) && days > 0 ? `${days} ngày liền trước` : 'kỳ trước'
}

/** The longest range still drawn a column a day (a quarter); a longer one is drawn a column a month. */
const DAILY_SPAN_DAYS = 92

/**
 * How the chart's columns are grouped. The range decides it, so there is nothing to pick beside the range: a week or a
 * month reads by day, most of a year by month.
 */
export function groupingFor(range: RevenueRange): RevenueGroupBy {
  return spanDays(range) > DAILY_SPAN_DAYS ? 'MONTH' : 'DAY'
}

/** The range chosen and the report it loads; a refused range keeps its message by the inputs. */
export function useRevenueReport() {
  const [today] = useState(todayInVietnam)
  const [preset, setPresetState] = useState<RevenuePreset>('30d')
  const [custom, setCustom] = useState<RevenueRange>(() => presetRange('30d', today))
  const [rangeError, setRangeError] = useState<string | null>(null)

  const range = preset === 'custom' ? custom : presetRange(preset, today)
  const groupBy = groupingFor(range)
  const resource = useScheduleResource(
    `revenue:${range.from}:${range.to}:${groupBy}`,
    async () => {
      try {
        const report = await getRevenueReport({ ...range, groupBy })
        setRangeError(null)
        return report
      } catch (error) {
        setRangeError(error instanceof ApiError && error.status === 400 ? getErrorMessage(error) : null)
        throw error
      }
    }
  )

  const setPreset = (next: Exclude<RevenuePreset, 'custom'>) => {
    setRangeError(null)
    setPresetState(next)
  }
  const setCustomRange = (next: RevenueRange) => {
    setRangeError(null)
    setPresetState('custom')
    setCustom(next)
  }

  return {
    today,
    preset,
    range,
    setPreset,
    setCustomRange,
    report: resource.data,
    status: resource.status,
    errorMessage: resource.errorMessage,
    rangeError,
    reload: resource.reload,
  }
}