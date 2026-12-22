import Card, { CardTitle } from '../../../ui/Card'
import ResourceState from '../../common/ResourceState'
import { useGoalGap } from '../../../../hooks/useGoalGap'
import { useLearningProfileDialog } from '../../../../hooks/useLearningProfileDialog'
import GoalGapCard from './GoalGapCard'
import GoalGapSkeleton from './GoalGapSkeleton'

/** "Khoảng cách tới mục tiêu": how far the learner's estimated score is from the goal's score. */
export default function GoalRoutePanel({ onNavigate }: { onNavigate: (path: string) => void }) {
  const gap = useGoalGap()
  const openGoalForm = useLearningProfileDialog()

  return (
    <Card as="section" aria-labelledby="goal-route-heading" className="space-y-4 rounded-3xl p-4">
      <CardTitle id="goal-route-heading" className="mb-0 text-xl">Khoảng cách tới mục tiêu</CardTitle>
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
    </Card>
  )
}
