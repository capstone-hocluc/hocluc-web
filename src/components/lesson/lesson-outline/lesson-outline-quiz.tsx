import type { CourseStudyQuiz } from '../../../services/courseService'
import type { LessonQuiz } from '../../../services/lessonService'
import { getQuizLockMessage } from '../../../lib/quizLock'
import { quizTypeLabel } from '../../../lib/quiz-types'
import LessonOutlineItem from './lesson-outline-item'

interface Props {
  quiz: CourseStudyQuiz | LessonQuiz
  nested?: boolean
  onOpenQuiz: (quizId: string) => void
}

/** A quiz in the outline, with the attempts used and whether it can be opened, as on the course page. */
export default function LessonOutlineQuiz({ quiz, nested, onOpenQuiz }: Props) {
  // With no attempt left the quiz is locked, but its results can still be seen.
  const seeResults = quiz.locked && quiz.lockReason === 'NO_ATTEMPTS_LEFT' && quiz.attemptsUsed > 0
  const state = quiz.passed
    ? 'Đã đạt'
    : seeResults
      ? 'Xem kết quả'
      : quiz.locked
        ? 'Chưa mở'
        : quiz.inProgressAttemptId
          ? 'Tiếp tục làm bài'
          : 'Làm bài'
  return (
    <LessonOutlineItem
      kind="QUIZ"
      nested={nested}
      title={quiz.title}
      meta={[
        quizTypeLabel(quiz.type),
        quiz.questionCount ? `${quiz.questionCount} câu` : '',
        `${quiz.attemptsUsed}/${quiz.maxAttempts} lượt`,
        state,
      ]
        .filter(Boolean)
        .join(' · ')}
      current={false}
      done={quiz.passed}
      doneLabel={null}
      disabled={quiz.locked && !seeResults}
      hint={quiz.locked && !seeResults ? getQuizLockMessage(quiz.lockReason) : undefined}
      onClick={() => onOpenQuiz(quiz.id)}
    />
  )
}
