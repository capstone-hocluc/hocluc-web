import Button from '../../ui/Button'
import Progress from '../../ui/Progress'
import Skeleton from '../../ui/Skeleton'
import OutcomeMiniBar from '../course/outcome-progress/OutcomeMiniBar'
import StatusBadge from '../../ui/StatusBadge'
import { useGoalGap } from '../../../hooks/useGoalGap'
import { useLearningProfileDialog } from '../../../hooks/useLearningProfileDialog'
import { summarizeMockExams } from '../../../lib/mockExamScore'
import type { CourseExamSummary } from '../../../services/courseService'

const DEFAULT_SCALE_MAX = 1200

/** `exams` is null while the course's exams load, and 'error' when they could not be read. */
export default function RoadmapMockScore({ exams }: { exams: CourseExamSummary[] | null | 'error' }) {
  const goal = useGoalGap()
  const editGoals = useLearningProfileDialog()

  if (exams === null || goal.status === 'loading') {
    return <div className="space-y-2 rounded-xl border border-line p-3" role="status" aria-label="Đang tải điểm thi thử">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-2.5 w-full rounded-full" />
      <Skeleton className="h-5 w-40" />
    </div>
  }

  const scaleMax = goal.data?.scaleMax ?? DEFAULT_SCALE_MAX
  const target = goal.data?.targetScore ?? null
  const { total, taken, score } = exams === 'error' ? { total: 0, taken: 0, score: null } : summarizeMockExams(exams, scaleMax)

  return <section aria-label="Điểm thi thử" className="space-y-2 rounded-xl border border-line p-3">
    <h3 className="text-sm font-semibold text-text-secondary">Điểm thi thử</h3>
    {score == null ? (
      <p className="text-sm text-text-secondary">
        {exams === 'error' ? 'Chưa tải được điểm thi thử.' : total ? 'Bạn chưa làm đề thi thử nào.' : 'Khóa học chưa có đề thi thử.'}
      </p>
    ) : <>
      <p className="flex items-baseline justify-between gap-2">
        <span><strong className="text-2xl text-text-heading">{score}</strong><span className="text-sm text-text-secondary">/{scaleMax}</span></span>
        {taken > 1 && <span className="text-xs text-text-secondary">Trung bình {taken} đề</span>}
      </p>
      {target == null
        ? <Progress value={score / scaleMax * 100} size="sm" aria-label={`${score} trên ${scaleMax} điểm`} />
        : <OutcomeMiniBar entry={null} current={Math.min(1, score / scaleMax)} threshold={Math.min(1, target / scaleMax)}
            label={`${score} trên ${scaleMax} điểm, mục tiêu ${target}`} />}
    </>}
    {target == null ? (
      <Button size="sm" appearance="outline" className="w-full" onClick={editGoals}>Đặt điểm mục tiêu</Button>
    ) : (
      <p className="flex flex-wrap items-center justify-between gap-2 text-sm text-text-secondary">
        <span>Mục tiêu <strong className="text-text-heading">{target}</strong></span>
        {score != null && (score >= target
          ? <StatusBadge tone="success" size="sm">Đã đạt mục tiêu</StatusBadge>
          : <StatusBadge tone="warning" size="sm">Còn thiếu {target - score} điểm</StatusBadge>)}
      </p>
    )}
  </section>
}
