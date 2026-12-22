import { useId, useState } from 'react'
import Card from '../../../ui/Card'
import { Accordion } from '../../../ui/Accordion'
import StatusBadge from '../../../ui/StatusBadge'
import { ChevronDown } from '../../../console/icons'
import ResourceState from '../../common/ResourceState'
import { usePageResource } from '../../../../hooks/usePageResource'
import { getMyOutcomeProgress } from '../../../../services/outcomeProgressService'
import OutcomeCourseGroup from './OutcomeCourseGroup'
import OutcomeProgressRow from './OutcomeProgressRow'
import OutcomeProgressSkeleton from './OutcomeProgressSkeleton'
import { formatThresholdPercent } from './outcome-progress-format'
import { defaultOpenGroupIds, groupOutcomesByCourse, isAssessedOutcome } from './outcome-progress-groups'

interface OutcomeProgressSectionProps {
  courseId: string
  onOpenLesson: (lessonId: string, courseId?: string) => void
}

/**
 * "Tiến bộ theo chuẩn đầu ra": one line per learning outcome, grouped by child course in a main course. It folds to
 * its title while no quiz has been graded, so the course content stays near the top.
 */
export default function OutcomeProgressSection({ courseId, onOpenLesson }: OutcomeProgressSectionProps) {
  const resource = usePageResource(() => getMyOutcomeProgress(courseId), [courseId], {
    forbidden: false,
    notFound: false,
  })
  const [chosenOpen, setChosenOpen] = useState<boolean | null>(null)
  const listId = useId()
  const data = resource.data

  if (resource.status === 'ready' && data && data.outcomes.length === 0) return null

  const ready = resource.status === 'ready' && data != null
  const groups = data ? groupOutcomesByCourse(data.outcomes, data.checkpoints, data.courseId, data.courseTitle) : []
  const isGrouped = groups.length > 1
  const assessed = !!data && data.outcomes.some(isAssessedOutcome)
  const open = chosenOpen ?? assessed
  const threshold = data && data.passThreshold > 0 ? data.passThreshold : 0.7

  return (
    <Card as="section" aria-labelledby="outcome-progress-heading" className="space-y-3 rounded-3xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0">
          <button id="outcome-progress-heading" type="button" aria-expanded={ready ? open : undefined} aria-controls={ready ? listId : undefined}
            disabled={!ready} onClick={() => setChosenOpen(!open)}
            className="group flex cursor-pointer items-center gap-2 text-left text-xl font-semibold text-text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-default">
            <ChevronDown size={18} className={`shrink-0 transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
            Tiến bộ theo chuẩn đầu ra
          </button>
        </h2>
        {ready && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-text-body">Ngưỡng đạt {formatThresholdPercent(threshold)}%</span>
            {assessed
              ? <StatusBadge tone="success">Đạt {data.summary.achievedCount}/{data.summary.totalCount}</StatusBadge>
              : <StatusBadge tone="neutral">Chưa có bài được chấm</StatusBadge>}
          </span>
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
      {ready && open && data.outcomes.length > 0 && (
        <div id={listId}>
          {isGrouped ? (
            <Accordion
              key={`${data.courseId}:${data.summary.achievedCount}:${data.summary.totalCount}`}
              type="multiple"
              defaultValue={defaultOpenGroupIds(groups, !assessed)}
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
            <ul className="divide-y divide-line">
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
        </div>
      )}
    </Card>
  )
}
