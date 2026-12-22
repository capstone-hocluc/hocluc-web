import type { OutcomeCheckpoint, StudentOutcome } from '../../../../services/outcomeProgressService'

export interface OutcomeCourseGroupData {
  courseId: string
  courseTitle: string
  outcomes: StudentOutcome[]
  achievedCount: number
  totalCount: number
  currentAverage: number | null
}

function clampMastery(mastery: number | null | undefined) {
  return mastery == null || Number.isNaN(mastery) ? null : Math.max(0, Math.min(1, mastery))
}

/** Where a learning outcome started (on entering the course) and where it stands now, each 0–1 or null. */
export function outcomeEnds(outcome: StudentOutcome, checkpoints: OutcomeCheckpoint[]) {
  const entryCheckpoint = checkpoints.find((checkpoint) => checkpoint.kind === 'ENTRY')
  const lastCheckpoint = [...checkpoints].reverse().find((checkpoint) => checkpoint.kind === 'END' || checkpoint.kind === 'CURRENT')
    ?? checkpoints[checkpoints.length - 1]
  const entryPoint = entryCheckpoint && outcome.points.find((item) => item.checkpointKey === entryCheckpoint.key)
  const lastPoint = outcome.points.find((item) => item.checkpointKey === lastCheckpoint?.key)
    ?? outcome.points[outcome.points.length - 1]
  return {
    entry: clampMastery(entryPoint?.mastery),
    entryLabel: entryCheckpoint?.label ?? 'Vào khóa',
    current: clampMastery(lastPoint?.mastery),
    currentLabel: lastCheckpoint?.label ?? 'Hiện tại',
  }
}

export function isAssessedOutcome(outcome: StudentOutcome) {
  return outcome.status !== 'NOT_ASSESSED'
}

export function groupOutcomesByCourse(
  outcomes: StudentOutcome[],
  checkpoints: OutcomeCheckpoint[],
  fallbackCourseId: string,
  fallbackCourseTitle: string
): OutcomeCourseGroupData[] {
  const order: string[] = []
  const groups = new Map<string, { courseId: string; courseTitle: string; outcomes: StudentOutcome[] }>()
  for (const outcome of outcomes) {
    const courseId = outcome.courseId || fallbackCourseId
    const courseTitle = outcome.courseTitle || fallbackCourseTitle
    let group = groups.get(courseId)
    if (!group) {
      group = { courseId, courseTitle, outcomes: [] }
      groups.set(courseId, group)
      order.push(courseId)
    }
    group.outcomes.push(outcome)
  }
  return order.map((courseId) => {
    const group = groups.get(courseId)!
    const masteryValues = group.outcomes
      .map((outcome) => outcomeEnds(outcome, checkpoints).current)
      .filter((value): value is number => value != null)
    const currentAverage = masteryValues.length
      ? masteryValues.reduce((sum, value) => sum + value, 0) / masteryValues.length
      : null
    return {
      courseId: group.courseId,
      courseTitle: group.courseTitle,
      outcomes: group.outcomes,
      achievedCount: group.outcomes.filter((outcome) => outcome.status === 'ACHIEVED').length,
      totalCount: group.outcomes.length,
      currentAverage,
    }
  })
}

export function defaultOpenGroupIds(groups: OutcomeCourseGroupData[], allUnassessed: boolean) {
  if (!groups.length || allUnassessed) return []
  const firstAssessed = groups.find((group) => group.outcomes.some(isAssessedOutcome))
  return [firstAssessed?.courseId ?? groups[0].courseId]
}
