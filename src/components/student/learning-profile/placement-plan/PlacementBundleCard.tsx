import Button from '../../../ui/Button'
import type { PlacementBundle } from '../../../../services/placementPlanService'
import { bundleComparison, formatVnd } from './placement-plan-format'

interface PlacementBundleCardProps {
  bundle: PlacementBundle
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string) => void
}

const toneClass = { saving: 'text-success', even: 'text-text-heading', extra: 'text-text-heading' } as const

export default function PlacementBundleCard({ bundle, adding, onAdd, onOpenCourse }: PlacementBundleCardProps) {
  const comparison = bundleComparison(bundle)
  return (
    <article className={`space-y-2 rounded-2xl border-2 bg-surface px-4 py-3 ${bundle.recommended ? 'border-primary' : 'border-line-card'}`} aria-label={bundle.title}>
      {bundle.recommended && <p className="text-xs font-bold text-primary-text">Gợi ý</p>}
      <button type="button" className="text-left text-base font-bold text-text-heading hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={() => onOpenCourse(bundle.courseId)}>{bundle.title}</button>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-surface-brand px-3 py-2"><dt className="text-text-body">Giá gói</dt><dd className="font-bold text-text-heading">{formatVnd(bundle.price)}</dd></div>
        <div className="rounded-xl bg-surface-hover px-3 py-2"><dt className="text-text-body">Mua lẻ</dt><dd className="font-bold text-text-heading">{formatVnd(bundle.separatePrice)}</dd></div>
      </dl>
      <p className={`text-sm font-semibold ${toneClass[comparison.tone]}`}>{comparison.text}</p>
      <ul className="space-y-0.5 text-xs text-text-body">
        {bundle.covers.map((cover) => <li key={cover.categoryId}>{cover.categoryName}: {cover.courseTitle}{cover.price == null ? ' (không bán lẻ)' : ` · ${formatVnd(cover.price)}`}</li>)}
        {bundle.extraCourseTitles.length > 0 && <li>Kèm thêm: {bundle.extraCourseTitles.join(', ')}</li>}
        {bundle.ownedCourseTitles.length > 0 && <li>Bạn đã có: {bundle.ownedCourseTitles.join(', ')} (giá gói không giảm)</li>}
      </ul>
      <Button size="sm" shape="pill" appearance={bundle.recommended ? 'fill' : 'outline'} disabled={adding !== null} onClick={() => onAdd(bundle.courseId)}>
        {adding === bundle.courseId ? 'Đang thêm…' : 'Thêm gói vào giỏ'}
      </Button>
    </article>
  )
}
