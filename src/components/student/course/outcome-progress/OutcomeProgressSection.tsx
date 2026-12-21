import Card, { CardTitle } from '../../../ui/Card'
import { Accordion } from '../../../ui/Accordion'
import StatusBadge from '../../../ui/StatusBadge'
import ResourceState from '../../common/ResourceState'
import { usePageResource } from '../../../../hooks/usePageResource'
import { getMyOutcomeProgress } from '../../../../services/outcomeProgressService'
import OutcomeCheckpointStrip from './OutcomeCheckpointStrip'
import OutcomeCourseGroup from './OutcomeCourseGroup'
import OutcomeProgressRow from './OutcomeProgressRow'
import OutcomeProgressSkeleton from './OutcomeProgressSkeleton'
import { defaultOpenGroupIds, groupOutcomesByCourse, isAssessedOutcome } from './outcome-progress-groups'

interface OutcomeProgressSectionProps {
  courseId: string
  onOpenLesson: (lessonId: string, courseId?: string) => void
}

/** "Tiến bộ theo chuẩn đầu ra": checkpoints, per-child-course groups and one dumbbell row per CLO. */
export default function OutcomeProgressSection({ courseId, onOpenLesson }: OutcomeProgressSectionProps) {
  const resource = usePageResource(() => getMyOutcomeProgress(courseId), [courseId], {
    forbidden: false,
    notFound: false,
  })
  const data = resource.data

  if (resource.status === 'ready' && data && data.outcomes.length === 0) return null

  const groups = data ? groupOutcomesByCourse(data.outcomes, data.checkpoints, data.courseId, data.courseTitle) : []
  const isGrouped = groups.length > 1
  const allUnassessed = !!data && data.outcomes.length > 0 && !data.outcomes.some(isAssessedOutcome)
  const defaultOpen = defaultOpenGroupIds(groups, allUnassessed)

  return (
    <Card as="section" aria-labelledby="outcome-progress-heading" className="space-y-4 rounded-3xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle id="outcome-progress-heading" className="mb-0 text-xl">Tiến bộ theo chuẩn đầu ra</CardTitle>
        {resource.status === 'ready' && data && (
          <StatusBadge tone="success">
            Đạt {data.summary.achievedCount}/{data.summary.totalCount} chuẩn đầu ra
          </StatusBadge>
        )}
      </div>
      <ResourceState
        imageSrc="/mascot/03.png"
        status={resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
        loading={<OutcomeProgressSkeleton />}
        error={{ title: 'Không thể tải tiến bộ theo chuẩn đầu ra' }}
      />
      {resource.status === 'ready' && data && data.outcomes.length > 0 && (
        <>
          <OutcomeCheckpointStrip checkpoints={data.checkpoints} />
          {isGrouped && allUnassessed && (
            <p className="rounded-2xl border border-line-card bg-surface px-4 py-3 text-sm font-semibold text-text-body">
              Chưa có bài kiểm tra nào được chấm trong khóa này
            </p>
          )}
          {isGrouped ? (
            <Accordion
              key={`${data.courseId}:${data.summary.achievedCount}:${data.summary.totalCount}`}
              type="multiple"
              defaultValue={defaultOpen}
              className="space-y-3"
            >
              {groups.map((group) => (
                <OutcomeCourseGroup
                  key={group.courseId}
                  group={group}
                  checkpoints={data.checkpoints}
                  passThreshold={data.passThreshold}
                  onOpenLesson={onOpenLesson}
                />
              ))}
            </Accordion>
          ) : (
            <ul className="space-y-3">
              {data.outcomes.map((outcome) => (
                <OutcomeProgressRow
                  key={outcome.outcomeId}
                  outcome={outcome}
                  checkpoints={data.checkpoints}
                  passThreshold={data.passThreshold}
                  onOpenLesson={onOpenLesson}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  )
}
