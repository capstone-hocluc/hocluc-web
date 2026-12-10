import { CheckCircle2 } from '../console/icons'
import type { LessonDetail } from '../../services/lessonService'
import Button from '../ui/Button'

interface LessonInfoCardProps {
  lesson: LessonDetail
  completing: boolean
  onMarkComplete: () => void
}

// The foot of a reading lesson: its progress and the "mark complete" action.
function LessonInfoCard({ lesson, completing, onMarkComplete }: LessonInfoCardProps) {
  const isCompleted = lesson.progress?.status === 'COMPLETED'
  const canMarkComplete = Boolean(lesson.owned) && !isCompleted
  const percent = Math.max(0, Math.min(100, lesson.progress?.progressPercentage ?? 0))

  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-text-secondary">Tiến độ bài học: {percent}%</span>
        {lesson.progress?.chapterCompleted && (
          <span className="inline-flex items-center gap-1.5 text-badge-success-text">
            <CheckCircle2 size={16} />
            Chương đã hoàn thành
          </span>
        )}
      </div>
      {isCompleted ? (
        <span className="inline-flex items-center gap-1.5 font-semibold text-badge-success-text">
          <CheckCircle2 size={18} />
          Đã hoàn thành
        </span>
      ) : (
        canMarkComplete && (
          <Button onClick={onMarkComplete} disabled={completing}>
            {completing ? 'Đang lưu...' : 'Đánh dấu hoàn thành'}
          </Button>
        )
      )}
    </footer>
  )
}

export default LessonInfoCard
