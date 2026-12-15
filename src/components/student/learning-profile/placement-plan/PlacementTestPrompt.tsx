import { usePageResource } from '../../../../hooks/usePageResource'
import { getPlacementPlan } from '../../../../services/placementPlanService'
import Skeleton from '../../../ui/Skeleton'
import PlacementTestEntry from './PlacementTestEntry'

/** The placement-test entry on its own, for the self-assessment step of the learning-profile dialog. */
export default function PlacementTestPrompt({ onOpen }: { onOpen: (path: string) => void }) {
  const plan = usePageResource(getPlacementPlan, [])
  if (plan.status === 'loading') return <Skeleton className="h-16 rounded-2xl" />
  if (plan.status !== 'ready' || !plan.data) return null
  return (
    <section aria-label="Bài kiểm tra đầu vào" className="flex flex-col gap-2">
      <h3 className="text-sm font-bold text-text-heading">Bài kiểm tra đầu vào</h3>
      <PlacementTestEntry plan={plan.data} onOpen={onOpen} />
    </section>
  )
}
