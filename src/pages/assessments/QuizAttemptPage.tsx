import { useRef } from 'react'
import AttemptWorkspace from '../../components/assessment/AttemptWorkspace'
import BackLink from '../../components/student/common/BackLink'
import ResourceState from '../../components/student/common/ResourceState'
import StudentPageContainer from '../../components/student/layout/StudentPageContainer'
import Skeleton from '../../components/ui/Skeleton'
import { useAttemptSession } from '../../hooks/useAttemptSession'
import { usePageResource } from '../../hooks/usePageResource'
import { getQuiz, openAttempt, questionsInAttempt, type QuizDetail } from '../../services/assessmentService'
import { getAssessmentLockMessage } from '../../lib/quizLock'
import { refreshCredits } from '../../lib/credits'
import { bySequence } from '../../lib/sequence'
import styles from '../../components/assessment/AssessmentWorkspace.module.css'

interface QuizAttemptPageProps {
  quizId: string
  attemptId: string
  onExit: (quizId: string) => void
  /** The quiz goes along so the caller can pick what to show after it. */
  onSubmitted: (attemptId: string, quiz: QuizDetail | undefined) => void
}

// Taking a course quiz: loads the quiz + attempt, the shared attempt session
// handles answers / timer / submit, AttemptWorkspace renders it.
function QuizAttemptPage({ quizId, attemptId, onExit, onSubmitted }: QuizAttemptPageProps) {
  // The session is made before the quiz loads, so the quiz reaches its submit callback through a ref.
  const loadedQuiz = useRef<QuizDetail | undefined>(undefined)
  const session = useAttemptSession((submittedId) => {
    void refreshCredits()
    onSubmitted(submittedId, loadedQuiz.current)
  })
  const { data, status, errorMessage, reload } = usePageResource(
    async () => {
      const [quiz, attempt] = await Promise.all([getQuiz(quizId), openAttempt(attemptId)])
      return { quiz, attempt }
    },
    [quizId, attemptId],
    { onLoaded: ({ quiz, attempt }) => { loadedQuiz.current = quiz; session.hydrate(attempt) } }
  )

  // An attempt on an exam that was replaced leaves to the exam now in use, as its review does.
  const backToQuiz = () => onExit(data?.quiz.replacedByQuizId ?? quizId)

  return (
    <StudentPageContainer width="fluid" className={styles.page}>
      {/* The attempt page has no sidebar, so a load that hangs or fails still needs a way out. */}
      {(status === 'loading' || status === 'error') && <BackLink onClick={backToQuiz}>Quay lại bài kiểm tra</BackLink>}
      <ResourceState
        status={status}
        errorMessage={errorMessage}
        onRetry={reload}
        loading={
          <div className={styles.attemptGrid}>
            <Skeleton className="h-72 rounded-2xl" />
            <div className={`${styles.questions} ${styles.desk}`}>
              <Skeleton className="mx-auto h-[720px] w-full max-w-[210mm] rounded-none" />
            </div>
          </div>
        }
        forbidden={{
          title: getAssessmentLockMessage(null),
          actionLabel: 'Quay lại bài kiểm tra',
          onAction: backToQuiz,
        }}
        notFound={{
          title: 'Không tìm thấy bài làm.',
          actionLabel: 'Quay lại bài kiểm tra',
          onAction: backToQuiz,
        }}
        error={{ title: 'Không thể tải bài làm.' }}
      />

      {status === 'ready' && data && (
        <AttemptWorkspace
          session={session}
          title={data.quiz.title}
          questions={bySequence(questionsInAttempt(data.quiz.questions, data.attempt))}
          sections={data.quiz.sections}
          groups={data.quiz.groups}
          onExit={backToQuiz}
          onViewResult={() => session.attempt && onSubmitted(session.attempt.attemptId, data.quiz)}
        />
      )}
    </StudentPageContainer>
  )
}

export default QuizAttemptPage
