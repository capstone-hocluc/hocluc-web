import Button from '../../../ui/Button'
import { ArrowRight } from '../../../console/icons'
import { studentRoutes } from '../../../../lib/studentRoutes'
import type { PlacementPlan, PlacementSitting } from '../../../../services/placementPlanService'
import { levelLabel, placementAction } from './placement-plan-format'
import ScoreRing from './ScoreRing'
import SubjectScoreBar from './SubjectScoreBar'

interface PlacementResultSummaryProps {
  result: PlacementSitting
  quiz: PlacementPlan['placementQuiz']
  onOpen: (path: string) => void
}

/** The latest sitting: overall score as a ring, the test's own button, then one bar per subject, weakest first. */
export default function PlacementResultSummary({ result, quiz, onOpen }: PlacementResultSummaryProps) {
  const takenOn = new Date(result.takenAt).toLocaleDateString('vi-VN')
  const action = quiz ? placementAction(quiz, true) : null
  const subjects = [...result.subjects].sort((a, b) => a.percentage - b.percentage)
  return (
    <div className="grid gap-5 rounded-3xl bg-surface-brand p-4 sm:p-5 min-[1400px]:grid-cols-[auto_minmax(0,1fr)] min-[1400px]:items-center">
      <div className="flex flex-wrap items-center gap-4">
        <ScoreRing value={result.overallPercentage} caption={levelLabel[result.level]} />
        <div className="min-w-0 space-y-0.5 min-[1400px]:max-w-64">
          <p className="text-sm font-bold text-text-heading">Kết quả gần nhất</p>
          <p className="text-xs text-text-body">{result.quizTitle} · {takenOn}</p>
          {quiz && <p className="text-xs text-text-body">Đã làm {quiz.attemptsUsed}/{quiz.maxAttempts} lượt</p>}
          {result.autoSubmitted && <p className="text-xs text-text-body">Nộp khi hết giờ, câu chưa làm tính là sai.</p>}
          {quiz && action && <Button size="sm" shape="pill" appearance="outline" className="mt-2" disabled={action.disabled} onClick={() => onOpen(studentRoutes.quiz(quiz.quizId))}>
            {action.label}{!action.disabled && <ArrowRight size={16} />}
          </Button>}
        </div>
      </div>
      <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Kết quả theo môn">
        {subjects.map((subject) => <SubjectScoreBar key={subject.categoryId} subject={subject} />)}
      </ul>
    </div>
  )
}
