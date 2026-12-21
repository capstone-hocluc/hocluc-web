import type { SuggestedGoalFit, SuggestedLevelFit } from '../../../../services/courseService'
import type { GoalGap } from '../../../../services/goalGapService'

export type FitChipTone = 'success' | 'warning' | 'primary' | 'neutral'

export function formatScore(value: number) {
  return Math.round(value).toLocaleString('vi-VN')
}

export function goalGapSummary(gap: GoalGap) {
  const parts: string[] = []
  if (gap.gap != null) {
    if (gap.gap > 0) parts.push(`Còn thiếu ${formatScore(gap.gap)} điểm`)
    else if (gap.gap === 0) parts.push('Đã đạt mục tiêu')
    else parts.push(`Vượt mục tiêu ${formatScore(Math.abs(gap.gap))} điểm`)
  }
  if (gap.daysLeft != null) parts.push(`${formatScore(gap.daysLeft)} ngày`)
  return parts.join(' · ')
}

export function goalFitChip(fit?: SuggestedGoalFit | null): { label: string; tone: FitChipTone } | null {
  if (fit === 'REACHES_GOAL') return { label: 'Đạt mục tiêu', tone: 'success' }
  if (fit === 'BELOW_GOAL') return { label: 'Dưới mục tiêu', tone: 'warning' }
  return null
}

export function levelFitChip(fit?: SuggestedLevelFit | null): { label: string; tone: FitChipTone } | null {
  if (fit === 'MATCH') return { label: 'Hợp trình độ', tone: 'primary' }
  if (fit === 'TOO_HARD') return { label: 'Khó hơn trình độ', tone: 'warning' }
  if (fit === 'TOO_EASY') return { label: 'Dễ hơn trình độ', tone: 'neutral' }
  return null
}
