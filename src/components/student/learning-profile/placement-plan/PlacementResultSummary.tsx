import type { PlacementSitting } from '../../../../services/placementPlanService'
import { levelLabel } from './placement-plan-format'
import ScoreRing from './ScoreRing'
import SubjectScoreBar from './SubjectScoreBar'

/** The latest sitting: overall score as a ring, then one bar per subject in the subject's colour. */
export default function PlacementResultSummary({ result }: { result: PlacementSitting }) {
  const takenOn = new Date(result.takenAt).toLocaleDateString('vi-VN')
  return (
    <div className="grid gap-5 rounded-3xl bg-surface-brand p-4 sm:p-5 min-[1400px]:grid-cols-[auto_minmax(0,1fr)] min-[1400px]:items-center">
      <div className="flex items-center gap-3 sm:gap-4">
        <img src="/mascot/02.png" alt="" className="size-20 shrink-0 object-contain sm:size-24" />
        <ScoreRing value={result.overallPercentage} caption={levelLabel[result.level]} />
        <div className="min-w-0 min-[1400px]:max-w-56">
          <p className="text-sm font-bold text-text-heading">Kết quả gần nhất</p>
          <p className="mt-0.5 text-xs text-text-body">Làm ngày {takenOn}</p>
          {result.autoSubmitted && <p className="mt-1 text-xs text-text-body">Nộp khi hết giờ, câu chưa làm tính là sai.</p>}
        </div>
      </div>
      <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Kết quả theo môn">
        {result.subjects.map((subject) => <SubjectScoreBar key={subject.categoryId} subject={subject} />)}
      </ul>
    </div>
  )
}
