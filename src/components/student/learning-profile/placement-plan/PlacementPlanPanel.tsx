import ResourceState from '../../common/ResourceState'
import { usePageResource } from '../../../../hooks/usePageResource'
import { getPlacementPlan } from '../../../../services/placementPlanService'
import PlacementBundleCard from './PlacementBundleCard'
import PlacementPlanSkeleton from './PlacementPlanSkeleton'
import PlacementSteps from './PlacementSteps'
import PlacementTestEntry from './PlacementTestEntry'
import { formatVnd } from './placement-plan-format'
import { useAddToCart } from './useAddToCart'
import { studentRoutes } from '../../../../lib/studentRoutes'

/**
 * The placement test, then the route of child courses and the bundles built from its latest result. It sits under the
 * general competency, which already shows the scores by subject, so it does not repeat them.
 */
export default function PlacementPlanPanel({ onNavigate }: { onNavigate: (path: string) => void }) {
  const plan = usePageResource(getPlacementPlan, [])
  const cart = useAddToCart(onNavigate)
  const openCourse = (courseId: string, owned = false) => onNavigate(owned ? studentRoutes.courseStudy(courseId) : `/courses/${encodeURIComponent(courseId)}`)
  const data = plan.data
  return (
    <section aria-label="Lộ trình từ bài kiểm tra đầu vào" className="min-w-0 space-y-4 border-t border-line pt-4">
      <ResourceState status={plan.status} errorMessage={plan.errorMessage} onRetry={plan.reload}
        loading={<PlacementPlanSkeleton />} error={{ title: 'Không thể tải lộ trình từ bài kiểm tra' }} />
      {plan.status === 'ready' && data && <>
        <PlacementTestEntry plan={data} onOpen={onNavigate} />
        {data.result && data.steps.length === 0 && <p className="text-sm text-text-body">Các môn trong bài đều ở mức khá tốt, chưa cần khóa bổ trợ.</p>}
        {data.steps.length > 0 && <section className="min-w-0 space-y-3" aria-labelledby="placement-route-heading">
          <h3 id="placement-route-heading" className="text-base font-bold text-text-heading">Lộ trình đề xuất</h3>
          <PlacementSteps steps={data.steps} subjects={data.result?.subjects ?? []} adding={cart.adding} onAdd={(id) => void cart.add(id)} onOpenCourse={openCourse} />
          {data.separateTotal > 0 && <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-hover px-4 py-2.5 text-sm text-text-body">Mua lẻ các khóa cần học <strong className="text-base text-text-heading">{formatVnd(data.separateTotal)}</strong></p>}
        </section>}
        {data.steps.length > 0 && data.bundles.length > 0 && <section className="min-w-0 space-y-3" aria-label="Gói khóa học">
          <h3 className="text-base font-bold text-text-heading">Gói có các khóa này</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] items-start gap-4">
            {data.bundles.map((bundle) => <PlacementBundleCard key={bundle.courseId} bundle={bundle} adding={cart.adding} onAdd={(id) => void cart.add(id)} onOpenCourse={openCourse} />)}
          </div>
        </section>}
      </>}
    </section>
  )
}
