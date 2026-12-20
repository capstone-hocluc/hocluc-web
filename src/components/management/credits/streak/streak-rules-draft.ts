import type { StreakRules } from '../../../../services/streakAdminService'

export type RuleKey = Exclude<keyof StreakRules, 'milestones'>

export interface MilestoneRow {
  /** Local key only, so a row keeps its inputs while others are added or removed. */
  key: number
  days: string
  stars: string
}

export interface StreakRulesDraft {
  values: Record<RuleKey, string>
  milestones: MilestoneRow[]
}

export const RULE_FIELDS: { key: RuleKey; label: string; min: number; max: number; unit?: 'star' }[] = [
  { key: 'dailyReward', label: 'Thưởng mỗi ngày học', min: 0, max: 1000000, unit: 'star' },
  { key: 'monthlyCap', label: 'Trần thưởng mỗi tháng', min: 0, max: 1000000, unit: 'star' },
  { key: 'bonusTtlDays', label: 'Hạn dùng Star thưởng (ngày)', min: 1, max: 3650 },
  { key: 'freezePrice', label: 'Giá một lượt bảo vệ chuỗi', min: 0, max: 1000000, unit: 'star' },
  { key: 'maxFreezes', label: 'Số lượt bảo vệ giữ tối đa', min: 0, max: 1000 },
  { key: 'practicePassPercentage', label: 'Điểm đạt bài luyện tập (%)', min: 0, max: 100 },
]

let nextKey = 0

export function draftOf(rules: StreakRules): StreakRulesDraft {
  const values = Object.fromEntries(RULE_FIELDS.map((f) => [f.key, String(rules[f.key])])) as Record<RuleKey, string>
  const milestones = Object.entries(rules.milestones)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([days, stars]) => ({ key: nextKey++, days, stars: String(stars) }))
  return { values, milestones }
}

export function emptyMilestone(): MilestoneRow {
  return { key: nextKey++, days: '', stars: '' }
}

const wholeIn = (text: string, min: number, max: number) => {
  const value = Number(text)
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max ? value : null
}

/** The rules to send, or the first problem a person must fix. */
export function rulesOf(draft: StreakRulesDraft): StreakRules | string {
  const rules: Partial<StreakRules> = {}
  for (const field of RULE_FIELDS) {
    const value = wholeIn(draft.values[field.key], field.min, field.max)
    if (value === null) return `${field.label}: nhập số nguyên từ ${field.min} đến ${field.max}.`
    rules[field.key] = value
  }
  const milestones: Record<string, number> = {}
  for (const row of draft.milestones) {
    const days = wholeIn(row.days, 1, 3650)
    const stars = wholeIn(row.stars, 0, 1000000)
    if (days === null || stars === null) return 'Mốc thưởng: ngày từ 1 đến 3650, Star từ 0 đến 1000000.'
    if (Object.hasOwn(milestones, days)) return `Mốc ${days} ngày bị trùng.`
    milestones[days] = stars
  }
  return { ...(rules as Omit<StreakRules, 'milestones'>), milestones }
}
