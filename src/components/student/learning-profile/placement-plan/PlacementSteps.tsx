import Button from '../../../ui/Button'
import type { PlacementStep } from '../../../../services/placementPlanService'
import { formatPercent, formatVnd } from './placement-plan-format'

interface PlacementStepsProps {
  steps: PlacementStep[]
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string, owned?: boolean) => void
}

const statusLabel = { OWNED: 'Đã có', TO_BUY: 'Nên học', NO_COURSE: 'Chưa có khóa phù hợp' } as const

export default function PlacementSteps({ steps, adding, onAdd, onOpenCourse }: PlacementStepsProps) {
  return (
    <ol className="space-y-2.5" aria-label="Thứ tự học đề xuất">
      {steps.map((step) => (
        <li key={step.categoryId} className="flex gap-3 rounded-2xl border border-line-card bg-surface px-4 py-3">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-brand text-sm font-bold text-primary-text">{step.order}</span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-bold text-text-heading">{step.categoryName} · {formatPercent(step.percentage)} <span className="font-semibold text-text-body">· {statusLabel[step.status]}</span></p>
            {step.course && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" className="min-w-0 text-left text-sm font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={() => onOpenCourse(step.course!.courseId, step.status === 'OWNED')}>
                  {step.course.title}{step.course.broaderSubject ? ' (môn rộng hơn)' : ''}
                </button>
                {step.status === 'TO_BUY' && <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-text-heading">{formatVnd(step.course.price)}</span>
                  <Button size="sm" shape="pill" appearance="outline" disabled={adding !== null} onClick={() => onAdd(step.course!.courseId)}>
                    {adding === step.course.courseId ? 'Đang thêm…' : 'Thêm vào giỏ'}
                  </Button>
                </div>}
              </div>
            )}
            {step.course && step.course.matchedWeakSkillNames.length > 0 && <p className="text-xs text-text-body">Có dạy: {step.course.matchedWeakSkillNames.join(', ')}</p>}
            {step.alternatives.length > 0 && <p className="text-xs text-text-body">Khóa khác: {step.alternatives.map((option) => `${option.title} (${formatVnd(option.price)})`).join(' · ')}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}
