import Button from '../../../ui/Button'
import { ShoppingCart, Sparkles } from '../../../console/icons'
import type { PlacementBundle } from '../../../../services/placementPlanService'
import BundlePriceCompare from './BundlePriceCompare'
import CourseThumb from './CourseThumb'
import { bundleComparison, formatVnd } from './placement-plan-format'
import SubjectTile from './SubjectTile'

interface PlacementBundleCardProps {
  bundle: PlacementBundle
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string) => void
}

const toneClass = { saving: 'bg-practice-soft text-success', even: 'bg-surface-hover text-text-heading', extra: 'bg-surface-hover text-text-heading' } as const

export default function PlacementBundleCard({ bundle, adding, onAdd, onOpenCourse }: PlacementBundleCardProps) {
  const comparison = bundleComparison(bundle)
  return (
    <article className={`overflow-hidden rounded-3xl border-2 bg-surface ${bundle.recommended ? 'border-primary shadow-card' : 'border-line-card'}`} aria-label={bundle.title}>
      <button type="button" tabIndex={-1} aria-hidden className="relative block w-full" onClick={() => onOpenCourse(bundle.courseId)}>
        <CourseThumb imageUrl={bundle.imageUrl} categoryName={null} className={`w-full ${bundle.imageUrl ? 'aspect-[16/7]' : 'h-14'}`} />
        {bundle.recommended && <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-white shadow-sm"><Sparkles size={13} />Gợi ý</span>}
      </button>
      <div className="space-y-3 p-4">
        <button type="button" className="text-left text-base leading-snug font-bold text-text-heading hover:text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={() => onOpenCourse(bundle.courseId)}>{bundle.title}</button>
        <BundlePriceCompare price={bundle.price} separatePrice={bundle.separatePrice} />
        <p className={`rounded-xl px-3 py-1.5 text-sm font-bold ${toneClass[comparison.tone]}`}>{comparison.text}</p>
        <ul className="space-y-1.5" aria-label="Các khóa trong gói">
          {bundle.covers.map((cover) => (
            <li key={cover.categoryId} className="flex items-center gap-2 text-xs text-text-body">
              <SubjectTile categoryName={cover.categoryName} size="sm" />
              <span className="min-w-0 flex-1 truncate" title={cover.courseTitle}>{cover.courseTitle}</span>
              <span className="shrink-0 font-semibold text-text-heading">{cover.price == null ? 'Không bán lẻ' : formatVnd(cover.price)}</span>
            </li>
          ))}
        </ul>
        {bundle.extraCourseTitles.length > 0 && (
          <details className="text-xs text-text-body">
            <summary className="cursor-pointer font-semibold text-primary-text">Kèm thêm {bundle.extraCourseTitles.length} khóa</summary>
            <p className="mt-1">{bundle.extraCourseTitles.join(', ')}</p>
          </details>
        )}
        {bundle.ownedCourseTitles.length > 0 && <p className="text-xs text-text-body">Bạn đã có: {bundle.ownedCourseTitles.join(', ')} (giá gói không giảm)</p>}
        <Button size="sm" shape="pill" className="w-full justify-center" appearance={bundle.recommended ? 'fill' : 'outline'} disabled={adding !== null} onClick={() => onAdd(bundle.courseId)}>
          <ShoppingCart size={15} />{adding === bundle.courseId ? 'Đang thêm…' : 'Thêm gói vào giỏ'}
        </Button>
      </div>
    </article>
  )
}
