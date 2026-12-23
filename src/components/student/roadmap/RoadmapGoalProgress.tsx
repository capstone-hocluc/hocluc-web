import Button from '../../ui/Button'
import Skeleton from '../../ui/Skeleton'
import StatusBadge from '../../ui/StatusBadge'
import AppLink from '../../landing-page/AppLink'
import { formatScore } from '../learning-profile/goal-route/goal-route-format'
import { useGoalGap } from '../../../hooks/useGoalGap'
import { useLearningProfileDialog } from '../../../hooks/useLearningProfileDialog'
import { summarizeMockExams } from '../../../lib/mockExamScore'
import { studentRoutes } from '../../../lib/studentRoutes'
import type { CourseExamSummary } from '../../../services/courseService'

const DEFAULT_SCALE_MAX = 1200

const percent = (value: number, max: number) => `${Math.max(0, Math.min(100, value / max * 100))}%`

function GoalProgressSkeleton() {
  return <div className="space-y-3" role="status" aria-label="Đang tải mục tiêu điểm">
    <Skeleton className="h-4 w-24" />
    <div className="flex items-end justify-between"><Skeleton className="h-9 w-28" /><Skeleton className="h-7 w-16" /></div>
    <Skeleton className="h-2 w-full rounded-full" />
    <Skeleton className="h-5 w-36" />
    <Skeleton className="h-14 w-full" />
  </div>
}

/** The score bar: filled to the current score, a tick at the target. */
function GoalBar({ current, target, max, label }: { current: number | null; target: number; max: number; label: string }) {
  const reached = current != null && current >= target
  return <span role="img" aria-label={label} className="relative block h-2 w-full rounded-full bg-line-soft">
    {current != null && <span aria-hidden="true" className={`absolute inset-y-0 left-0 rounded-full ${reached ? 'bg-practice' : 'bg-primary'}`}
      style={{ width: percent(current, max) }} />}
    <span aria-hidden="true" className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-practice" style={{ left: percent(target, max) }} />
  </span>
}

/**
 * The target score against where the student stands now: the average of the course's mock exams,
 * or the placement estimate before any mock exam. `exams` is null while they load and 'error' when they failed.
 */
export default function RoadmapGoalProgress({ exams }: { exams: CourseExamSummary[] | null | 'error' }) {
  const goal = useGoalGap()
  const editGoals = useLearningProfileDialog()
  if (exams === null || goal.status === 'loading') return <GoalProgressSkeleton />

  const gap = goal.data
  const max = gap?.scaleMax || DEFAULT_SCALE_MAX
  const target = gap?.targetScore ?? null
  const mock = exams === 'error' ? { total: 0, taken: 0, score: null } : summarizeMockExams(exams, max)
  const placement = gap?.estimatedScore ?? null
  const current = mock.score != null
    ? { score: mock.score, label: mock.taken > 1 ? `Thi thử · TB ${mock.taken} đề` : 'Thi thử' }
    : placement != null ? { score: placement, label: 'Đầu vào (ước tính)' } : null
  const missing = target != null && current ? target - current.score : null
  const targetName = [gap?.targetUniversityName, gap?.targetMajorName].filter(Boolean).join(' · ')
  const mockText = exams === 'error' ? 'Chưa tải được'
    : mock.score != null ? `${formatScore(mock.score)} điểm` : mock.total ? 'Chưa làm đề' : 'Khóa chưa có đề'

  return <section aria-label="Mục tiêu điểm" className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold text-text-secondary">Mục tiêu điểm</h3>
      {target != null && <button type="button" onClick={editGoals}
        className="text-xs font-semibold text-primary-text hover:underline focus-visible:underline">Sửa</button>}
    </div>
    {target == null ? (
      <div className="space-y-2 rounded-xl border border-dashed border-line-card p-3 text-center">
        <p className="text-sm text-text-secondary">Đặt điểm mục tiêu để biết bạn còn cách bao xa.</p>
        <Button size="sm" className="w-full" onClick={editGoals}>Đặt điểm mục tiêu</Button>
      </div>
    ) : <>
      {targetName && <p className="-mt-2 truncate text-xs text-text-muted" title={targetName}>{targetName}</p>}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-text-secondary">{current?.label ?? 'Hiện tại'}</p>
          <p className="tabular-nums">
            <strong className="text-3xl leading-none font-extrabold text-primary-text">{current ? formatScore(current.score) : '—'}</strong>
            <span className="text-sm text-text-muted">/{formatScore(max)}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-text-secondary">Mục tiêu</p>
          <strong className="text-xl leading-none font-bold text-practice tabular-nums">{formatScore(target)}</strong>
        </div>
      </div>
      <GoalBar current={current?.score ?? null} target={target} max={max}
        label={`${current ? `${current.label} ${formatScore(current.score)}` : 'Chưa có điểm'}, mục tiêu ${formatScore(target)} trên ${formatScore(max)} điểm`} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {missing == null ? <span className="text-xs text-text-muted">Chưa có điểm để so</span>
          : missing > 0 ? <StatusBadge tone="warning" size="sm">Còn thiếu {formatScore(missing)} điểm</StatusBadge>
            : <StatusBadge tone="success" size="sm">Đã đạt mục tiêu</StatusBadge>}
        {gap?.daysLeft != null && gap.daysLeft >= 0 && <span className="text-xs text-text-muted">Còn {formatScore(gap.daysLeft)} ngày thi</span>}
      </div>
    </>}
    <dl className="space-y-2 text-sm">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
        <dt className="text-text-secondary">Thi thử trong khóa</dt>
        <dd className="font-semibold text-text-heading">{mockText}</dd>
      </div>
      <div className="flex items-center justify-between gap-2">
        <dt className="text-text-secondary">Bài đầu vào</dt>
        <dd className="font-semibold text-text-heading">
          {placement != null ? `${formatScore(placement)} điểm`
            : <AppLink href={studentRoutes.placement()} className="text-primary-text hover:underline">Làm bài đầu vào</AppLink>}
        </dd>
      </div>
    </dl>
  </section>
}
