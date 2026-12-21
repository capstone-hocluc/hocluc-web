import { usePageResource } from '../../../../hooks/usePageResource'
import { studentRoutes } from '../../../../lib/studentRoutes'
import { getPlacementPlan } from '../../../../services/placementPlanService'
import Skeleton from '../../../ui/Skeleton'
import Button from '../../../ui/Button'
import PlacementTestEntry from '../placement-plan/PlacementTestEntry'

/** The placement-test entry inside the goal-gap card; falls back to the placement test list if the plan cannot load. */
export default function GoalPlacementPrompt({ onOpen }: { onOpen: (path: string) => void }) {
  const plan = usePageResource(getPlacementPlan, [])
  if (plan.status === 'loading') return <Skeleton className="h-[68px] rounded-2xl" />
  if (plan.status === 'ready' && plan.data) return <PlacementTestEntry plan={plan.data} onOpen={onOpen} />
  return (
    <div className="flex justify-end">
      <Button size="sm" shape="pill" appearance="outline" onClick={() => onOpen(studentRoutes.assessments('free'))}>
        Làm bài kiểm tra đầu vào
      </Button>
    </div>
  )
}
