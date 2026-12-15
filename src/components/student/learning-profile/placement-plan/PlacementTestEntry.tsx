import Button from '../../../ui/Button'
import { ArrowRight } from '../../../console/icons'
import { studentRoutes } from '../../../../lib/studentRoutes'
import type { PlacementPlan } from '../../../../services/placementPlanService'
import { placementAction } from './placement-plan-format'

interface PlacementTestEntryProps {
  plan: PlacementPlan
  onOpen: (path: string) => void
}

/** Opens the published placement test (or resumes it) through the normal quiz page. */
export default function PlacementTestEntry({ plan, onOpen }: PlacementTestEntryProps) {
  const quiz = plan.placementQuiz
  if (!quiz) {
    return <div className="rounded-2xl border border-dashed border-line-card bg-surface px-4 py-3">
      <p className="text-sm font-semibold text-text-heading">Hiện chưa có bài kiểm tra đầu vào</p>
    </div>
  }
  const action = placementAction(quiz, Boolean(plan.result))
  const meta = [quiz.durationMinutes ? `${quiz.durationMinutes} phút` : null, `Đã làm ${quiz.attemptsUsed}/${quiz.maxAttempts} lượt`].filter(Boolean).join(' · ')
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-card bg-surface-brand px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-bold text-text-heading">{quiz.title}</p>
        <p className="mt-0.5 text-xs text-text-body">{meta}</p>
      </div>
      <Button size="sm" shape="pill" disabled={action.disabled} onClick={() => onOpen(studentRoutes.quiz(quiz.quizId))}>
        {action.label}{!action.disabled && <ArrowRight size={16} />}
      </Button>
    </div>
  )
}
