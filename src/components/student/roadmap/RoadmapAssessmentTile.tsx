import type { CourseStudyQuiz } from '../../../services/courseService'
import { quizTypeLabel } from '../../../lib/quiz-types'
import { hasCompletedExam } from '../course/courseExamState'
import { FileQuestion } from '../../console/icons'
import Button from '../../ui/Button'

export default function RoadmapAssessmentTile({ quiz, onOpenQuiz }: {
  quiz: CourseStudyQuiz
  onOpenQuiz: (quizId: string) => void
}) {
  const completed = hasCompletedExam(quiz)
  const label = quiz.locked ? 'Xem chi tiết' : quiz.inProgressAttemptId ? 'Tiếp tục' : completed ? 'Xem kết quả' : 'Làm bài'
  const tone = completed ? 'border-success/25 bg-success/8' : 'border-primary/25 bg-primary/5'
  return <article className={`flex min-w-0 flex-col gap-3 rounded-2xl border p-4 ${tone}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-brand px-2.5 py-1 text-xs font-bold text-primary-text">
        <FileQuestion size={15} aria-hidden="true" />{quizTypeLabel(quiz.type)}
      </span>
      <span className="text-xs font-semibold text-text-secondary">{completed ? 'Đã làm' : quiz.locked ? 'Chưa khả dụng' : 'Chưa làm'}</span>
    </div>
    <div className="flex-1 space-y-1">
      <h3 className="break-words text-base font-bold text-text-heading">{quiz.title}</h3>
      <p className="text-xs text-text-secondary">{quiz.questionCount} câu hỏi{quiz.durationMinutes ? ` · ${quiz.durationMinutes} phút` : ''}</p>
      {quiz.bestPercentage != null && <p className="text-xs font-semibold text-success">Điểm cao nhất: {quiz.bestPercentage}%</p>}
    </div>
    <div><Button size="sm" shape="pill" appearance="outline" className="border-line-card bg-surface text-text-heading hover:border-primary/40 hover:bg-surface-brand" onClick={() => onOpenQuiz(quiz.id)}>{label}</Button></div>
  </article>
}
