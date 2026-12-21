import type { ClassOutcomeCell } from '../../../services/outcomeProgressService'

export type HeatmapTone = 'success' | 'warning' | 'danger' | 'neutral'

export const HEATMAP_TONE_CLASS: Record<HeatmapTone, string> = {
  success: 'bg-badge-success-bg text-badge-success-text',
  warning: 'bg-badge-warning-bg text-badge-warning-text',
  danger: 'bg-badge-danger-bg text-badge-danger-text',
  neutral: 'bg-background-gray-secondary text-text-tertiary',
}

export function clampMastery(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return null
  return Math.max(0, Math.min(1, value))
}

export function formatMasteryTransition(entry: number | null | undefined, current: number | null | undefined) {
  const entryValue = clampMastery(entry)
  const currentValue = clampMastery(current)
  if (entryValue == null && currentValue == null) return '—'
  const from = entryValue == null ? '—' : String(Math.round(entryValue * 100))
  const to = currentValue == null ? '—' : `${Math.round(currentValue * 100)}%`
  return `${from}→${to}`
}

export function heatmapTone(current: number | null | undefined, passThreshold: number): HeatmapTone {
  const value = clampMastery(current)
  if (value == null) return 'neutral'
  const threshold = passThreshold > 0 ? passThreshold : 0.7
  if (value >= threshold) return 'success'
  if (value >= threshold * 0.5) return 'warning'
  return 'danger'
}

export function cellTone(cell: Pick<ClassOutcomeCell, 'current'> | undefined, passThreshold: number) {
  return heatmapTone(cell?.current ?? null, passThreshold)
}
