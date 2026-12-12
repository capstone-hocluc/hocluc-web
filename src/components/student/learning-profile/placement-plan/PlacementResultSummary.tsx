import type { PlacementSitting } from '../../../../services/placementPlanService'
import { formatPercent, levelLabel } from './placement-plan-format'

export default function PlacementResultSummary({ result }: { result: PlacementSitting }) {
  const takenOn = new Date(result.takenAt).toLocaleDateString('vi-VN')
  return (
    <div className="space-y-2">
      <p className="text-sm text-text-body">
        <strong className="text-text-heading">{result.quizTitle}</strong> · {takenOn} · Tổng {formatPercent(result.overallPercentage)} · {levelLabel[result.level]}
      </p>
      {result.autoSubmitted && <p className="text-xs text-text-body">Bài được nộp khi hết giờ, câu chưa làm tính là sai.</p>}
      <ul className="flex flex-wrap gap-1.5" aria-label="Kết quả theo môn">
        {result.subjects.map((subject) => (
          <li key={subject.categoryId} className={`rounded-full border-2 bg-surface px-2.5 py-1 text-sm text-text-heading ${subject.needsWork ? 'border-[#f8dc91]' : 'border-[#a7dfb5]'}`}>
            {subject.categoryName} · {formatPercent(subject.percentage)}
            <span className="text-text-body"> ({subject.correctCount}/{subject.totalCount}{subject.fewQuestions ? ', ít câu' : ''})</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
