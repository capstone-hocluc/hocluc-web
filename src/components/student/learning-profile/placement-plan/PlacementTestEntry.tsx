import Button from '../../../ui/Button'
import { ArrowRight } from '../../../console/icons'
import { studentRoutes } from '../../../../lib/studentRoutes'
import type { PlacementPlan } from '../../../../services/placementPlanService'
import { formatPercent, levelLabel, placementAction } from './placement-plan-format'

interface PlacementTestEntryProps {
  plan: PlacementPlan
  onOpen: (path: string) => void
}

/**
 * Opens the published placement test (or resumes it) through the normal quiz page, and names the sitting the route
 * below is built from.
 */
export default function PlacementTestEntry({ plan, onOpen }: PlacementTestEntryProps) {
  const quiz = plan.placementQuiz
  if (!quiz) {
    return <div className="rounded-2xl border border-dashed border-line-card bg-surface px-4 py-3">
      <p className="text-sm font-semibold text-text-heading">Hiện chưa có bài kiểm tra đầu vào</p>
    </div>
  }
  const result = plan.result
  const action = placementAction(quiz, Boolean(result))
  const meta = [quiz.durationMinutes ? `${quiz.durationMinutes} phút` : null, `Đã làm ${quiz.attemptsUsed}/${quiz.maxAttempts} lượt`].filter(Boolean).join(' · ')
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-card bg-surface-brand px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <img src="/mascot/02.png" alt="" className="size-12 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-text-heading">{quiz.title}</p>
          <p className="mt-0.5 text-xs text-text-body">{meta}</p>
          {result && <p className="mt-0.5 text-xs text-text-body">
            Lần gần nhất {new Date(result.takenAt).toLocaleDateString('vi-VN')}: <strong className="text-text-heading">{formatPercent(result.overallPercentage)} · {levelLabel[result.level]}</strong>
          </p>}
          {result?.autoSubmitted && <p className="mt-0.5 text-xs text-text-body">Nộp khi hết giờ, câu chưa làm tính là sai.</p>}
        </div>
      </div>
      <Button size="sm" shape="pill" disabled={action.disabled} onClick={() => onOpen(studentRoutes.quiz(quiz.quizId))}>
        {action.label}{!action.disabled && <ArrowRight size={16} />}
      </Button>
    </div>
  )
}
