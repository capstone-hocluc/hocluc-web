import Button from '../../../ui/Button'
import { ShoppingCart } from '../../../console/icons'
import type { PlacementStep, PlacementSubjectScore } from '../../../../services/placementPlanService'
import CourseThumb from './CourseThumb'
import { formatPercent, formatVnd } from './placement-plan-format'
import { placementSubject } from './placement-subject'

interface PlacementStepItemProps {
  step: PlacementStep
  /** The subject's line in the latest sitting, for how many answers were right. */
  subject: PlacementSubjectScore | undefined
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string, owned?: boolean) => void
}

const statusLabel = { OWNED: 'Đã có', TO_BUY: 'Nên học', NO_COURSE: 'Chưa có khóa phù hợp' } as const

/**
 * One stop of the suggested route: the course cover, then the subject and the course. Beside its rail on narrow
 * screens the cover sits at the card's side; in the wide row it tops the card.
 */
export default function PlacementStepItem({ step, subject, adding, onAdd, onOpenCourse }: PlacementStepItemProps) {
  const { Icon, tone, soft } = placementSubject(step.categoryName)
  const owned = step.status === 'OWNED'
  const course = step.course
  // Covers carry their own text, so they always keep 16:9 rather than being cropped to the card's height.
  const thumb = <CourseThumb imageUrl={course?.imageUrl ?? null} categoryName={course?.categoryName ?? step.categoryName} className="aspect-[16/9] w-full" />
  return (
    <article className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line-card bg-surface sm:flex-row xl:flex-col">
      <div className="sm:w-56 sm:shrink-0 sm:p-3 sm:pr-0 xl:w-auto xl:p-0">
        <div className="relative overflow-hidden sm:rounded-xl xl:rounded-none">
          {course
            ? <button type="button" tabIndex={-1} aria-hidden className="block w-full" onClick={() => onOpenCourse(course.courseId, owned)}>{thumb}</button>
            : thumb}
          <span className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap shadow-sm ${owned ? 'bg-practice-soft text-success' : 'bg-surface text-text-body'}`}>{statusLabel[step.status]}</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: soft, color: tone }}>
            <Icon size={13} className="shrink-0" /><span className="truncate" title={step.categoryName}>{step.categoryName}</span>{' '}<span className="shrink-0">· {formatPercent(step.percentage)}</span>
          </p>
          {subject && <span className="text-xs text-text-body">{subject.correctCount}/{subject.totalCount} câu{subject.fewQuestions ? ' · ít câu' : ''}</span>}
        </div>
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
  )
}
