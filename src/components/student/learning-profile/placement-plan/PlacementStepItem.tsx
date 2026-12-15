import Button from '../../../ui/Button'
import { Check, ShoppingCart } from '../../../console/icons'
import type { PlacementStep } from '../../../../services/placementPlanService'
import CourseThumb from './CourseThumb'
import { formatPercent, formatVnd } from './placement-plan-format'
import { placementSubject } from './placement-subject'

interface PlacementStepItemProps {
  step: PlacementStep
  last: boolean
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string, owned?: boolean) => void
}

const statusLabel = { OWNED: 'Đã có', TO_BUY: 'Nên học', NO_COURSE: 'Chưa có khóa phù hợp' } as const

export default function PlacementStepItem({ step, last, adding, onAdd, onOpenCourse }: PlacementStepItemProps) {
  const { Icon, tone, soft } = placementSubject(step.categoryName)
  const owned = step.status === 'OWNED'
  const course = step.course
  return (
    <li className="relative flex gap-3 pb-3 last:pb-0">
      <div className="flex w-9 shrink-0 flex-col items-center" aria-hidden>
        <span className={`grid size-9 place-items-center rounded-full text-sm font-extrabold text-white shadow-sm ${owned ? 'bg-success' : ''}`}
          style={owned ? undefined : { background: step.status === 'NO_COURSE' ? '#94a3b8' : tone }}>
          {owned ? <Check size={18} /> : step.order}
        </span>
        {!last && <span className="mt-1 w-0.5 flex-1 rounded-full bg-line-card" />}
      </div>
      <article className="flex min-w-0 flex-1 items-start gap-3 rounded-2xl border border-line-card bg-surface p-3">
        {course && (
          <button type="button" tabIndex={-1} aria-hidden className="shrink-0" onClick={() => onOpenCourse(course.courseId, owned)}>
            <CourseThumb imageUrl={course.imageUrl} categoryName={course.categoryName ?? step.categoryName} className="aspect-[16/10] w-28 rounded-xl sm:w-32" />
          </button>
        )}
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 whitespace-nowrap" style={{ background: soft, color: tone }}>
              <Icon size={13} />{step.categoryName} · {formatPercent(step.percentage)}
            </span>
            <span className={`rounded-full px-2 py-0.5 whitespace-nowrap ${owned ? 'bg-practice-soft text-success' : 'bg-surface-hover text-text-body'}`}>{statusLabel[step.status]}</span>
          </p>
          {course
            ? <button type="button" className="text-left text-sm leading-snug font-bold text-text-heading hover:text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={() => onOpenCourse(course.courseId, owned)}>
                {course.title}{course.broaderSubject ? ' (môn rộng hơn)' : ''}
              </button>
            : <p className="text-sm text-text-body">Chưa có khóa học cho môn này.</p>}
          {course && course.matchedWeakSkillNames.length > 0 && <p className="line-clamp-2 text-xs text-text-body">Có dạy: {course.matchedWeakSkillNames.join(', ')}</p>}
          {step.alternatives.length > 0 && <p className="line-clamp-2 text-xs text-text-body">Khóa khác: {step.alternatives.map((option) => `${option.title} (${formatVnd(option.price)})`).join(' · ')}</p>}
          {course && step.status === 'TO_BUY' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
              <span className="text-base font-extrabold text-text-heading">{formatVnd(course.price)}</span>
              <Button size="sm" shape="pill" appearance="outline" disabled={adding !== null} onClick={() => onAdd(course.courseId)}>
                <ShoppingCart size={15} />{adding === course.courseId ? 'Đang thêm…' : 'Thêm vào giỏ'}
              </Button>
            </div>
          )}
        </div>
      </article>
    </li>
  )
}
