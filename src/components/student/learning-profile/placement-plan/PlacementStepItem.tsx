import Button from '../../../ui/Button'
import { Check, ShoppingCart } from '../../../console/icons'
import type { PlacementStep } from '../../../../services/placementPlanService'
import CourseThumb from './CourseThumb'
import { formatPercent, formatVnd } from './placement-plan-format'
import { placementSubject } from './placement-subject'

interface PlacementStepItemProps {
  step: PlacementStep
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string, owned?: boolean) => void
}

const statusLabel = { OWNED: 'Đã có', TO_BUY: 'Nên học', NO_COURSE: 'Chưa có khóa phù hợp' } as const

/** One stop of the suggested route: the course cover with its place in the order, then the subject and the course. */
export default function PlacementStepItem({ step, adding, onAdd, onOpenCourse }: PlacementStepItemProps) {
  const { Icon, tone, soft } = placementSubject(step.categoryName)
  const owned = step.status === 'OWNED'
  const course = step.course
  const thumb = <CourseThumb imageUrl={course?.imageUrl ?? null} categoryName={course?.categoryName ?? step.categoryName} className="aspect-[16/9] w-full" />
  return (
    <li className="flex min-w-0">
      <article className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line-card bg-surface">
        <div className="relative">
          {course
            ? <button type="button" tabIndex={-1} aria-hidden className="block w-full" onClick={() => onOpenCourse(course.courseId, owned)}>{thumb}</button>
            : thumb}
          <span aria-hidden className={`absolute top-2 left-2 grid size-8 place-items-center rounded-full text-sm font-extrabold text-white shadow-sm ring-2 ring-white ${owned ? 'bg-success' : ''}`}
            style={owned ? undefined : { background: step.status === 'NO_COURSE' ? '#94a3b8' : tone }}>
            {owned ? <Check size={16} /> : step.order}
          </span>
          <span className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap shadow-sm ${owned ? 'bg-practice-soft text-success' : 'bg-surface text-text-body'}`}>{statusLabel[step.status]}</span>
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-3">
          <p className="inline-flex max-w-full items-center gap-1 self-start rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: soft, color: tone }}>
            <Icon size={13} className="shrink-0" /><span className="truncate" title={step.categoryName}>{step.categoryName}</span>{' '}<span className="shrink-0">· {formatPercent(step.percentage)}</span>
          </p>
          {course
            ? <button type="button" className="line-clamp-2 text-left text-sm leading-snug font-bold text-text-heading hover:text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={() => onOpenCourse(course.courseId, owned)}>
                {course.title}{course.broaderSubject ? ' (môn rộng hơn)' : ''}
              </button>
            : <p className="text-sm text-text-body">Chưa có khóa học cho môn này.</p>}
          {course && course.matchedWeakSkillNames.length > 0 && <p className="line-clamp-2 text-xs text-text-body">Có dạy: {course.matchedWeakSkillNames.join(', ')}</p>}
          {step.alternatives.length > 0 && <p className="line-clamp-2 text-xs text-text-body">Khóa khác: {step.alternatives.map((option) => `${option.title} (${formatVnd(option.price)})`).join(' · ')}</p>}
          {course && step.status === 'TO_BUY' && (
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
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
