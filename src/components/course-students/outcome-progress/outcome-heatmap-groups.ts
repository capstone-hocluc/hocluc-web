import type { ClassOutcomeCell, ClassOutcomeStudent, ClassOutcomeSummary } from '../../../services/outcomeProgressService'

export interface HeatmapCellValue {
  entry: number | null
  current: number | null
}

export interface ClassOutcomeCourseGroup {
  courseId: string
  courseTitle: string
  outcomes: ClassOutcomeSummary[]
}

export function groupClassOutcomesByCourse(
  outcomes: ClassOutcomeSummary[],
  fallbackCourseId: string
): ClassOutcomeCourseGroup[] {
  const order: string[] = []
  const groups = new Map<string, ClassOutcomeCourseGroup>()
  for (const outcome of outcomes) {
    const courseId = outcome.courseId || fallbackCourseId
    const courseTitle = outcome.courseTitle || courseId
    let group = groups.get(courseId)
    if (!group) {
      group = { courseId, courseTitle, outcomes: [] }
      groups.set(courseId, group)
      order.push(courseId)
    }
    group.outcomes.push(outcome)
  }
  return order.map((courseId) => groups.get(courseId)!)
}

export function shortCourseTitle(title: string) {
  return title.replace(/^Luyện thi\s+ĐGNL\s+ĐHQG-HCM\s+\d{4}\s*·\s*/i, '').trim() || title
}

export function averageHeatmapCells(cells: Pick<ClassOutcomeCell, 'entry' | 'current'>[]): HeatmapCellValue {
  let entrySum = 0
  let entryCount = 0
  let currentSum = 0
  let currentCount = 0
  for (const cell of cells) {
    if (cell.entry != null && !Number.isNaN(cell.entry)) {
      entrySum += cell.entry
      entryCount += 1
    }
    if (cell.current != null && !Number.isNaN(cell.current)) {
      currentSum += cell.current
      currentCount += 1
    }
  }
  return {
    entry: entryCount ? entrySum / entryCount : null,
    current: currentCount ? currentSum / currentCount : null,
  }
}

function courseOutcomeIds(outcomes: ClassOutcomeSummary[]) {
  return new Set(outcomes.map((outcome) => outcome.outcomeId))
}

export function studentCourseCell(
  cells: Pick<ClassOutcomeCell, 'outcomeId' | 'entry' | 'current'>[],
  outcomes: ClassOutcomeSummary[]
): HeatmapCellValue {
  const ids = courseOutcomeIds(outcomes)
  return averageHeatmapCells(cells.filter((cell) => ids.has(cell.outcomeId)))
}

export function classCourseCell(
  students: Pick<ClassOutcomeStudent, 'cells'>[],
  outcomes: ClassOutcomeSummary[]
): HeatmapCellValue {
  const ids = courseOutcomeIds(outcomes)
  return averageHeatmapCells(students.flatMap((student) => student.cells.filter((cell) => ids.has(cell.outcomeId))))
}
