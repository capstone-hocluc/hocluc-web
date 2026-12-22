import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getClassOutcomeProgress } from '../../../services/outcomeProgressService'
import EmptyState from '../../console/empty-state'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import ClassOutcomeProgressSkeleton from './ClassOutcomeProgressSkeleton'
import OutcomeHeatmap from './OutcomeHeatmap'
import OutcomeHeatmapLegend from './OutcomeHeatmapLegend'

/** "Tiến bộ lớp" on a course detail: students x CLO heatmap with the class-average row. */
export default function ClassOutcomeProgressPanel({ courseId }: { courseId: string }) {
  const resource = useScheduleResource(`class-outcome-progress:${courseId}`, () =>
    getClassOutcomeProgress(courseId)
  )
  const loading = resource.status === 'loading' || resource.status === 'idle'
  const data = resource.data
  const empty = !!data && (data.outcomes.length === 0 || data.students.length === 0)

  return (
    <ScheduleResourceState
      status={loading ? 'ready' : resource.status}
      errorMessage={resource.errorMessage}
      onRetry={resource.reload}
    >
      {loading && <ClassOutcomeProgressSkeleton />}
      {!loading && data && (
        empty ? (
          <EmptyState title="Chưa có dữ liệu tiến bộ theo chuẩn đầu ra." />
        ) : (
          <section aria-label="Tiến bộ lớp theo chuẩn đầu ra" className="space-y-3">
            <OutcomeHeatmapLegend passThreshold={data.passThreshold} />
            <OutcomeHeatmap data={data} />
          </section>
        )
      )}
    </ScheduleResourceState>
  )
}
