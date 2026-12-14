import type { GoalGap } from '../../../../services/goalGapService'
import Button from '../../../ui/Button'
import GoalGapScale from './GoalGapScale'
import GoalPlacementPrompt from './GoalPlacementPrompt'
import { goalGapSummary } from './goal-route-format'

interface GoalGapCardProps {
  gap: GoalGap
  onEditGoal: () => void
  onOpenPlacement: (path: string) => void
}

/** The estimated score against the learner's target on the 0-1200 scale, with the gap and days left. */
export default function GoalGapCard({ gap, onEditGoal, onOpenPlacement }: GoalGapCardProps) {
  const hasTarget = gap.targetScore != null
  const hasEstimate = gap.estimatedScore != null
  const targetName = [gap.targetUniversityName, gap.targetMajorName].filter(Boolean).join(' · ')

  if (!hasTarget) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-line-card bg-surface px-4 py-4">
        <p className="text-base font-bold text-text-heading">Chưa đặt điểm mục tiêu</p>
        <Button size="sm" shape="pill" onClick={onEditGoal}>Đặt mục tiêu</Button>
      </div>
    )
  }

  return (
    <div className="space-y-4 rounded-2xl bg-surface-brand p-4 sm:p-5">
      {targetName && <p className="text-sm font-semibold text-text-body">{targetName}</p>}
      <GoalGapScale
        current={hasEstimate ? gap.estimatedScore : null}
        target={gap.targetScore}
        scaleMax={gap.scaleMax}
      />
      {hasEstimate ? (
        gap.gap != null && (
          <p className="rounded-xl bg-surface px-4 py-2.5 text-center text-lg font-bold text-primary-text">
            {goalGapSummary(gap)}
          </p>
        )
      ) : (
        <div className="space-y-2">
          <p className="text-center text-base font-bold text-text-heading">Chưa có điểm ước tính từ bài đầu vào</p>
          <GoalPlacementPrompt onOpen={onOpenPlacement} />
        </div>
      )}
    </div>
  )
}
