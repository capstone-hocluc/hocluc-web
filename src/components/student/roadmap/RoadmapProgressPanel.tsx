import Card from '../../ui/Card'
import Progress from '../../ui/Progress'
import type { CourseExamSummary } from '../../../services/courseService'
import type { RoadmapPhase } from '../../../services/roadmapService'
import RoadmapGoalProgress from './RoadmapGoalProgress'

export default function RoadmapProgressPanel({ phases, exams }: {
  phases: RoadmapPhase[]
  exams: CourseExamSummary[] | null | 'error'
}) {
  const total = phases.reduce((sum, phase) => sum + phase.totalLessons, 0)
  const completed = phases.reduce((sum, phase) => sum + phase.completedLessons, 0)
  const mastered = phases.reduce((sum, phase) => sum + phase.skippedMasteredLessons, 0)
  const remaining = Math.max(0, total - completed - mastered)
  const percent = total ? Math.round((completed + mastered) / total * 100) : 0
  return <Card as="section" padding="lg" radius="xl" className="space-y-4">
    <h2 className="text-lg font-bold text-text-heading">Tiến độ học</h2>
    <RoadmapGoalProgress exams={exams} />
    <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
      <h3 className="text-sm font-semibold text-text-secondary">Bài học</h3>
      <strong className="text-xl text-primary-text">{percent}%</strong>
    </div>
    <Progress value={percent} size="sm" aria-label="Tiến độ toàn lộ trình" />
    <dl className="space-y-3 text-sm">
      {[
        ['Tổng số bài', total, 'var(--color-primary)'],
        ['Đã hoàn thành', completed, 'var(--color-success)'],
        ['Đã vững kỹ năng', mastered, 'var(--color-primary)'],
        ['Còn lại', remaining, 'var(--color-text-muted)'],
      ].map(([label, value, color]) => <div key={label} className="flex items-center justify-between gap-2 border-b border-line pb-2 last:border-0 last:pb-0">
        <dt className="flex items-center gap-2 text-text-secondary"><span className="size-2.5 rounded-full" style={{ backgroundColor: String(color) }} />{label}</dt>
        <dd className="font-semibold text-text-heading">{value}</dd>
      </div>)}
    </dl>
  </Card>
}
