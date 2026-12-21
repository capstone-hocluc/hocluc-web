import type { QuizAreas, QuizQuestionArea } from '../../../services/quizLabelService'

export const UNKNOWN_AREA = 'Chưa rõ lĩnh vực'
export const CHECKING_AREA = 'Đang xác định'

/** What a question's row says about its area. */
export type AreaTag = { kind: 'area'; name: string } | { kind: 'checking' } | { kind: 'unknown' }

/**
 * An area it has; else "checking" while the labelling job still runs and the AI has not looked at the question yet;
 * else unknown - also when AI is off or the job failed, so a person chooses.
 */
export function areaTag(state: QuizQuestionArea | undefined, jobActive: boolean): AreaTag {
  if (state?.areaName) return { kind: 'area', name: state.areaName }
  if (jobActive && !state?.checked) return { kind: 'checking' }
  return { kind: 'unknown' }
}

export interface AreaSummary {
  counts: { name: string; count: number }[]
  unknown: number
}

/** Questions per area, areas in the order of the exam; questions with no area counted apart. */
export function summarizeAreas(areas: QuizAreas): AreaSummary {
  const byId = new Map<string, number>()
  let unknown = 0
  for (const question of areas.questions) {
    if (question.areaId) byId.set(question.areaId, (byId.get(question.areaId) ?? 0) + 1)
    else unknown += 1
  }
  const counts = areas.choices.flatMap(({ id, name }) => (byId.has(id) ? [{ name, count: byId.get(id) ?? 0 }] : []))
  // an area that is no longer offered still holds its questions
  const offered = new Set(areas.choices.map(({ id }) => id))
  for (const question of areas.questions) {
    if (question.areaId && !offered.has(question.areaId) && question.areaName && !counts.some(({ name }) => name === question.areaName)) {
      counts.push({ name: question.areaName, count: byId.get(question.areaId) ?? 0 })
    }
  }
  return { counts, unknown }
}

/** "Toán học 5 · Tiếng Anh 5 · Chưa rõ lĩnh vực 2" */
export function describeAreaSummary({ counts, unknown }: AreaSummary): string {
  const parts = counts.map(({ name, count }) => `${name} ${count}`)
  if (unknown > 0) parts.push(`${UNKNOWN_AREA} ${unknown}`)
  return parts.join(' · ')
}
