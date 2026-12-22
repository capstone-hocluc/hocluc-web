import type { PlacementSubjectScore } from '../../../../services/placementPlanService'
import { formatPercent } from './placement-plan-format'
import { placementSubject } from './placement-subject'
import SubjectTile from './SubjectTile'

export default function SubjectScoreBar({ subject }: { subject: PlacementSubjectScore }) {
  const { tone } = placementSubject(subject.categoryName)
  const percent = Math.max(0, Math.min(100, Math.round(subject.percentage)))
  return (
    <li className="flex min-w-0 items-center gap-3">
      <SubjectTile categoryName={subject.categoryName} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-semibold text-text-heading">{subject.categoryName}</span>
          <span className="shrink-0 font-bold text-text-heading">{formatPercent(subject.percentage)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={subject.categoryName}>
          <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(percent, 2)}%`, background: tone }} />
        </div>
        <p className="text-xs text-text-body">
          {subject.correctCount}/{subject.totalCount} câu{subject.fewQuestions ? ' · ít câu' : ''}
          {subject.needsWork && <span className="font-semibold text-[#a85a17]"> · Cần học thêm</span>}
        </p>
      </div>
    </li>
  )
}
