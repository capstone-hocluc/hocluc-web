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

/** The backend compares with the same number of days immediately before `from`, so name that span. */
export function previousLabel(range: RevenueRange): string {
  const days =
    Math.round((Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / 86_400_000) + 1
  return Number.isFinite(days) && days > 0 ? `${days} ngày liền trước` : 'kỳ trước'
}

/** Range choices, day/month grouping and the report they load; a refused range keeps its message by the inputs. */
export function useRevenueReport() {
  const [today] = useState(todayInVietnam)
  const [preset, setPresetState] = useState<RevenuePreset>('30d')
  const [custom, setCustom] = useState<RevenueRange>(() => presetRange('30d', today))
  const [groupBy, setGroupByState] = useState<RevenueGroupBy>('DAY')
  const [rangeError, setRangeError] = useState<string | null>(null)

  const range = preset === 'custom' ? custom : presetRange(preset, today)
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
  const setGroupBy = (next: RevenueGroupBy) => {
    setRangeError(null)
    setGroupByState(next)
  }

  return {
    today,
    preset,
    range,
    groupBy,
    setPreset,
    setCustomRange,
    setGroupBy,
    report: resource.data,
    status: resource.status,
    errorMessage: resource.errorMessage,
    rangeError,
    reload: resource.reload,
  }
}