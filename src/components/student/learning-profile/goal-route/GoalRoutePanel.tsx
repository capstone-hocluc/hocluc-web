import Card, { CardTitle } from '../../../ui/Card'
import ResourceState from '../../common/ResourceState'
import SuggestedCourses from '../../course/SuggestedCourses'
import { useCurrentUser } from '../../../../hooks/useCurrentUser'
import { useGoalGap } from '../../../../hooks/useGoalGap'
import { useLearningProfileDialog } from '../../../../hooks/useLearningProfileDialog'
import { studentRoutes } from '../../../../lib/studentRoutes'
import GoalGapCard from './GoalGapCard'
import GoalGapSkeleton from './GoalGapSkeleton'

/** "Mục tiêu & lộ trình phù hợp": the goal-gap card and the routes suggested from the learner's goal. */
export default function GoalRoutePanel({ onNavigate }: { onNavigate: (path: string) => void }) {
  const gap = useGoalGap()
  const openGoalForm = useLearningProfileDialog()
  const { profile } = useCurrentUser()
  const hasExamTarget = Boolean(profile?.studentProfile?.targetExam)

  return (
    <Card as="section" aria-labelledby="goal-route-heading" className="space-y-4 rounded-3xl p-4">
      <CardTitle id="goal-route-heading" className="mb-0 text-xl">Mục tiêu & lộ trình phù hợp</CardTitle>
      <ResourceState
        imageSrc="/mascot/03.png"
        status={gap.status}
        errorMessage={gap.errorMessage}
        onRetry={gap.reload}
        loading={<GoalGapSkeleton />}
        error={{ title: 'Không thể tải mục tiêu học tập' }}
      />
      {gap.status === 'ready' && gap.data && (
        <GoalGapCard gap={gap.data} onEditGoal={openGoalForm} onOpenPlacement={onNavigate} />
      )}
      {hasExamTarget && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold text-text-heading">Lộ trình gợi ý</h3>
          <SuggestedCourses
            embedded
            compact
            onOpen={(course) => onNavigate(course.purchased
              ? studentRoutes.courseStudy(course.id)
              : `/courses/${encodeURIComponent(course.id)}`)}
          />
        </div>
      )}
    </Card>
  )
}
