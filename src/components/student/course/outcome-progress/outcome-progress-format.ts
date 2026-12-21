import type { OutcomeStatus } from '../../../../services/outcomeProgressService'
import type { StatusBadgeTone } from './outcome-progress-types'

export const OUTCOME_STATUS_META: Record<OutcomeStatus, { label: string; tone: StatusBadgeTone }> = {
  ACHIEVED: { label: 'Đã đạt', tone: 'success' },
  IN_PROGRESS: { label: 'Chưa đạt', tone: 'warning' },
  NOT_ASSESSED: { label: 'Chưa đánh giá', tone: 'neutral' },
}

export function formatMasteryPercent(mastery: number | null | undefined) {
  if (mastery == null || Number.isNaN(mastery)) return '—'
  return `${Math.round(mastery * 100)}%`
}

export function formatThresholdPercent(threshold: number) {
  return Math.round(threshold * 100)
}

export function formatCheckpointDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}
