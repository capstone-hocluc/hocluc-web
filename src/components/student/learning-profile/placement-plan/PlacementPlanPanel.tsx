import Card, { CardTitle } from '../../../ui/Card'
import ResourceState from '../../common/ResourceState'
import { usePageResource } from '../../../../hooks/usePageResource'
import { getPlacementPlan } from '../../../../services/placementPlanService'
import PlacementBundleCard from './PlacementBundleCard'
import PlacementPlanSkeleton from './PlacementPlanSkeleton'
import PlacementResultSummary from './PlacementResultSummary'
import PlacementSteps from './PlacementSteps'
import PlacementTestEntry from './PlacementTestEntry'
import { formatVnd } from './placement-plan-format'
import { useAddToCart } from './useAddToCart'
import { studentRoutes } from '../../../../lib/studentRoutes'

/** Placement test entry plus the child-course roadmap and bundle comparison built from its latest result. */
export default function PlacementPlanPanel({ onNavigate }: { onNavigate: (path: string) => void }) {
  const plan = usePageResource(getPlacementPlan, [])
  const cart = useAddToCart(onNavigate)
  const openCourse = (courseId: string, owned = false) => onNavigate(owned ? studentRoutes.courseStudy(courseId) : `/courses/${encodeURIComponent(courseId)}`)
  const data = plan.data
  return (
    <Card as="section" aria-labelledby="placement-plan-heading" className="space-y-4 rounded-3xl p-4">
      <CardTitle id="placement-plan-heading" className="text-xl">Lộ trình từ bài kiểm tra đầu vào</CardTitle>
      <ResourceState status={plan.status} errorMessage={plan.errorMessage} onRetry={plan.reload}
        loading={<PlacementPlanSkeleton />} error={{ title: 'Không thể tải lộ trình từ bài kiểm tra' }} />
      {plan.status === 'ready' && data && <>
        <PlacementTestEntry plan={data} onOpen={onNavigate} />
        {data.result && <PlacementResultSummary result={data.result} />}
        {data.result && data.steps.length === 0 && <p className="text-sm text-text-body">Các môn trong bài đều ở mức khá tốt, chưa cần khóa bổ trợ.</p>}
        {data.steps.length > 0 && <div className={`grid items-start gap-4 ${data.bundles.length > 0 ? 'lg:grid-cols-[minmax(0,1fr)_360px]' : ''}`}>
          <div className="min-w-0 space-y-2">
            <h3 className="text-base font-bold text-text-heading">Thứ tự học</h3>
            <PlacementSteps steps={data.steps} adding={cart.adding} onAdd={(id) => void cart.add(id)} onOpenCourse={openCourse} />
            {data.separateTotal > 0 && <p className="ml-12 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-hover px-4 py-2.5 text-sm text-text-body">Mua lẻ các khóa cần học <strong className="text-base text-text-heading">{formatVnd(data.separateTotal)}</strong></p>}
          </div>
          {data.bundles.length > 0 && <aside className="min-w-0 space-y-2" aria-label="Gói khóa học">
            <h3 className="text-base font-bold text-text-heading">Gói có các khóa này</h3>
            {data.bundles.map((bundle) => <PlacementBundleCard key={bundle.courseId} bundle={bundle} adding={cart.adding} onAdd={(id) => void cart.add(id)} onOpenCourse={openCourse} />)}
          </aside>}
        </div>}
      </>}
    </Card>
  )
}
