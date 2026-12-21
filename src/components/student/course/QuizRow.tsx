import type { CourseStudyQuiz } from '../../../services/courseService'
import type { LessonQuiz } from '../../../services/lessonService'
import { getQuizLockMessage } from '../../../lib/quizLock'
import LearningStatus from '../common/LearningStatus'
import LearningTypeIcon from '../common/LearningTypeIcon'
import CurriculumRow from './CurriculumRow'
import { getQuizKind } from '../../../lib/learningType'
import { quizTypeLabel } from '../../../lib/quiz-types'

const statusText = 'text-[13px]'
const rowIcon = 'size-10 rounded-xl [&>svg]:size-5'

interface QuizRowProps {
  quiz: CourseStudyQuiz | LessonQuiz
  // Course Study and Lesson Detail use distinct copy for the same lock
  // concept - callers pass their own message; defaults to Course Study's.
  lockMessage?: string
  onOpenQuiz: (quizId: string) => void
}

function QuizRow({ quiz, lockMessage, onOpenQuiz }: QuizRowProps) {
  const kind = getQuizKind(quiz.type)
  const canViewHistory = quiz.locked && quiz.lockReason === 'NO_ATTEMPTS_LEFT' && quiz.attemptsUsed > 0
  const meta = [
    quiz.questionCount ? `${quiz.questionCount} câu` : '',
    quiz.durationMinutes ? `${quiz.durationMinutes} phút` : '',
  ].filter(Boolean)

  return (
    <CurriculumRow
      icon={<LearningTypeIcon type={kind} locked={quiz.locked} className={rowIcon} />}
      kind={quizTypeLabel(quiz.type)}
      title={quiz.title}
      meta={meta.length > 0 ? meta.join(' · ') : undefined}
      locked={quiz.locked}
      allowOpenWhenLocked={canViewHistory}
      lockNote={lockMessage ?? getQuizLockMessage(quiz.lockReason)}
      onClick={() => onOpenQuiz(quiz.id)}
      side={
        <>
          {(quiz.bestPercentage ?? 0) > 0 && (
            <span className="font-semibold text-practice">{quiz.bestPercentage}%</span>
          )}
          <span>
            {quiz.attemptsUsed}/{quiz.maxAttempts} lượt
          </span>
          {canViewHistory ? (
            <LearningStatus status="action" className={statusText}>Xem kết quả</LearningStatus>
          ) : quiz.locked ? (
            <LearningStatus status="locked" className={statusText}>
              Chưa mở
            </LearningStatus>
          ) : quiz.passed ? (
            <LearningStatus status="completed" className={statusText}>
              Đã đạt
            </LearningStatus>
          ) : (
            <LearningStatus status="action" className={statusText}>
              {quiz.inProgressAttemptId ? 'Tiếp tục làm bài' : 'Làm bài'}
            </LearningStatus>
          )}
        </>
      }
    />
  )
}

export default QuizRow
