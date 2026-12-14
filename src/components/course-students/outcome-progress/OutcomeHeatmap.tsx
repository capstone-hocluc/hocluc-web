import { useState } from 'react'
import type { ClassOutcomeProgress } from '../../../services/outcomeProgressService'
import OutcomeCloHeaderCell from './OutcomeCloHeaderCell'
import OutcomeCourseHeaderButton from './OutcomeCourseHeaderButton'
import OutcomeHeatmapCell from './OutcomeHeatmapCell'
import {
  classCourseCell,
  groupClassOutcomesByCourse,
  shortCourseTitle,
  studentCourseCell,
} from './outcome-heatmap-groups'

/** Students x CLO (or x child course) heatmap with a fixed student column and the class-average row. */
export default function OutcomeHeatmap({ data }: { data: ClassOutcomeProgress }) {
  const { outcomes, students, averages, passThreshold } = data
  const groups = groupClassOutcomesByCourse(outcomes, data.courseId)
  const multiCourse = groups.length > 1
  const [selection, setSelection] = useState<{ courseId: string; dataCourseId: string } | null>(null)
  const selectedCourseId = selection?.dataCourseId === data.courseId ? selection.courseId : null
  const selectedGroup = multiCourse && selectedCourseId
    ? groups.find((group) => group.courseId === selectedCourseId) ?? null
    : null
  const showCloColumns = !multiCourse || selectedGroup != null
  const cloOutcomes = selectedGroup ? selectedGroup.outcomes : outcomes
  const averagesByOutcome = new Map(averages.map((average) => [average.outcomeId, average]))

  return (
    <div className="space-y-3">
      {selectedGroup && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setSelection(null)}
            className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-line-card bg-surface px-3.5 py-1.5 text-sm font-semibold text-primary-text transition-colors hover:bg-surface-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            ← Tất cả khóa
          </button>
          <h3 className="min-w-0 text-base font-bold text-text-heading">{selectedGroup.courseTitle}</h3>
        </div>
      )}
      <div className="overflow-hidden rounded-xl border border-card-border bg-card-background">
        <div className="flex">
          <div className="w-52 shrink-0 border-r border-card-border">
            <div className="flex h-20 items-center border-b border-card-border bg-background-gray-secondary px-4 text-sm font-semibold text-text-primary">
              Học viên
            </div>
            {students.map((student) => (
              <div
                key={student.studentId}
                className="flex h-12 items-center border-b border-card-border bg-card-background px-4 text-sm font-medium text-text-primary"
              >
                <span className="block max-w-full truncate" title={student.fullName}>{student.fullName || 'Học viên'}</span>
              </div>
            ))}
            <div className="flex h-12 items-center border-b border-card-border bg-background-gray-secondary px-4 text-sm font-bold text-text-primary">
              Trung bình lớp
            </div>
          </div>
          <div className="min-w-0 flex-1 overflow-x-auto">
            <table className="w-max border-collapse text-left">
              <caption className="sr-only">Tiến bộ lớp theo chuẩn đầu ra</caption>
              <thead>
                <tr className="h-20">
                  {showCloColumns
                    ? cloOutcomes.map((outcome) => <OutcomeCloHeaderCell key={outcome.outcomeId} outcome={outcome} />)
                    : groups.map((group) => (
                      <OutcomeCourseHeaderButton
                        key={group.courseId}
                        courseId={group.courseId}
                        courseTitle={group.courseTitle}
                        shortTitle={shortCourseTitle(group.courseTitle)}
                        onSelect={(courseId) => setSelection({ courseId, dataCourseId: data.courseId })}
                      />
                    ))}
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const cellByOutcome = showCloColumns
                    ? new Map(student.cells.map((cell) => [cell.outcomeId, cell]))
                    : null
                  return (
                    <tr key={student.studentId} className="h-12">
                      {showCloColumns
                        ? cloOutcomes.map((outcome) => (
                          <OutcomeHeatmapCell
                            key={outcome.outcomeId}
                            cell={cellByOutcome?.get(outcome.outcomeId)}
                            passThreshold={passThreshold}
                          />
                        ))
                        : groups.map((group) => (
                          <OutcomeHeatmapCell
                            key={group.courseId}
                            cell={studentCourseCell(student.cells, group.outcomes)}
                            passThreshold={passThreshold}
                          />
                        ))}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="h-12">
                  {showCloColumns
                    ? cloOutcomes.map((outcome) => (
                      <OutcomeHeatmapCell
                        key={outcome.outcomeId}
                        cell={averagesByOutcome.get(outcome.outcomeId)}
                        passThreshold={passThreshold}
                        isAverage
                      />
                    ))
                    : groups.map((group) => (
                      <OutcomeHeatmapCell
                        key={group.courseId}
                        cell={classCourseCell(students, group.outcomes)}
                        passThreshold={passThreshold}
                        isAverage
                      />
                    ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
