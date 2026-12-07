import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { QuizPaperGroup, QuizPaperSection, QuizQuestion } from '../../services/assessmentService'
import type { AttemptSession } from '../../hooks/useAttemptSession'
import { useExamFullscreen } from '../../hooks/useExamFullscreen'
import { useExamKeyGuard } from '../../hooks/useExamKeyGuard'
import { useUnsavedActionGuard } from '../../hooks/useUnsavedActionGuard'
import { cn } from '../../lib/cn'
import BackLink from '../student/common/BackLink'
import Button from '../ui/Button'
import ConfirmDialog from '../ui/ConfirmDialog'
import Notice from '../ui/Notice'
import Progress from '../ui/Progress'
import FullscreenGate from './FullscreenGate'
import QuestionNavigator from './QuestionNavigator'
import QuizTimer from './QuizTimer'
import SubmitQuizDialog from './SubmitQuizDialog'
import AttemptPaper from './paper/AttemptPaper'
import PaperQuestion from './paper/PaperQuestion'
import PaperZoom from './paper/PaperZoom'
import { savedPaperZoom, savePaperZoom } from './paper/paper-zoom'
import styles from './AssessmentWorkspace.module.css'

interface AttemptWorkspaceProps {
  session: AttemptSession
  questions: QuizQuestion[]
  /** The paper's parts and shared passages, when it has them. */
  sections?: QuizPaperSection[]
  groups?: QuizPaperGroup[]
  title?: string
  onExit: () => void
  onViewResult: () => void
}

const NO_ANSWER: string[] = []

function AttemptWorkspace({ session, questions, sections, groups, title = 'Bài thi', onExit, onViewResult }: AttemptWorkspaceProps) {
  const { attempt, currentIndex, setCurrentIndex, selectedAnswers, inputsDisabled, submitting } = session
  const questionRefs = useRef(new Map<string, HTMLDivElement>())
  // Leaving an unsubmitted attempt (exit, Back, a link, closing the tab) asks first: the clock keeps running.
  const guarding = session.isActive && !submitting && questions.length > 0
  const leaveGuard = useUnsavedActionGuard(guarding)
  const { cancelDiscard } = leaveGuard
  // A leave question still open when the time runs out or the submit starts must not hold up the result page.
  useEffect(() => { if (!guarding) cancelDiscard() }, [guarding, cancelDiscard])
  // Taken fullscreen with keys locked; Esc asks before leaving, like the exit link.
  const screen = useExamFullscreen(guarding)
  const holdForFullscreen = screen.needed && !leaveGuard.hasPendingAction && !session.showSubmitDialog
  useExamKeyGuard(guarding, leaveGuard.hasPendingAction || session.showSubmitDialog || holdForFullscreen, onExit)
  const [zoom, setZoom] = useState(savedPaperZoom)
  const changeZoom = (next: number) => {
    setZoom(next)
    savePaperZoom(next)
  }

  // The questions get callbacks that never change, so a pick redraws only the question picked.
  const sessionRef = useRef(session)
  useLayoutEffect(() => { sessionRef.current = session })
  const pick = useCallback((question: QuizQuestion, index: number, optionIds: string[]) => {
    sessionRef.current.setCurrentIndex(index)
    sessionRef.current.chooseOptions(question, optionIds)
  }, [])
  const register = useCallback((questionId: string, element: HTMLDivElement | null) => {
    if (element) questionRefs.current.set(questionId, element)
    else questionRefs.current.delete(questionId)
  }, [])

  const currentQuestion = questions[currentIndex] ?? questions[0]
  if (!attempt) return null
  if (attempt.status !== 'IN_PROGRESS') return <div className={styles.attempt}>
    <BackLink onClick={onExit}>Quay lại bài kiểm tra</BackLink>
    <Notice className="justify-between"><span>Lượt làm này đã kết thúc.</span>{attempt.status === 'GRADED' && <Button shape="pill" size="sm" onClick={onViewResult}>Xem kết quả</Button>}</Notice>
  </div>
  if (!currentQuestion) return <div className={styles.attempt}>
    <BackLink onClick={onExit}>Quay lại bài kiểm tra</BackLink>
    <Notice>Đề thi chưa có câu hỏi để hiển thị.</Notice>
  </div>

  const goToQuestion = (questionId: string) => {
    const index = questions.findIndex(question => question.id === questionId)
    if (index < 0) return
    setCurrentIndex(index)
    const target = questionRefs.current.get(questionId)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }

  const unanswered = questions.length - session.answeredCount

  return <div className={styles.attempt}>
    <div className={styles.attemptGrid}>
      <aside className={styles.controls} aria-label="Thời gian và tiến độ làm bài">
        {!submitting && <BackLink onClick={onExit}>Thoát bài kiểm tra</BackLink>}
        {session.isActive && (attempt.deadlineAt ? <QuizTimer deadlineAt={attempt.deadlineAt} onExpire={session.handleExpire} /> : <Notice>Không giới hạn thời gian</Notice>)}
        {session.expired ? <Notice tone="warning"><div className="space-y-2"><p>{submitting ? 'Hết giờ. Đang nộp bài…' : 'Hết giờ. Chưa xác nhận được kết quả nộp bài.'}</p>{!submitting && <Button size="sm" appearance="outline" onClick={() => void session.retryExpiredSubmit()}>Thử nộp lại</Button>}</div></Notice>
          : session.failedQuestionIds.size > 0 ? <Notice tone="danger"><div className="space-y-2"><p>Còn {session.failedQuestionIds.size} đáp án chưa lưu. Hãy lưu lại trước khi nộp bài.</p><Button size="sm" appearance="outline" disabled={inputsDisabled} onClick={session.retryFailedAnswers}>Lưu lại đáp án</Button></div></Notice> : null}
        <section className={styles.navigator} aria-label="Tiến độ làm bài">
          <div><div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-bold">Tiến độ làm bài</h2><strong className="text-sm text-primary-text">{session.answeredCount}/{questions.length}</strong></div>
            <Progress value={questions.length ? session.answeredCount / questions.length * 100 : 0} aria-label="Tỷ lệ câu đã trả lời" />
            <p className="mt-2 text-xs text-text-secondary">Đã trả lời {session.answeredCount}/{questions.length} câu</p>
          </div>
          <nav aria-label="Danh sách câu hỏi"><QuestionNavigator questions={questions} currentQuestionId={currentQuestion.id} answeredQuestionIds={new Set(Object.keys(selectedAnswers))} disabled={submitting} onSelect={goToQuestion} /></nav>
          <ul className="flex flex-wrap gap-x-3 gap-y-2 text-xs text-text-secondary">
            <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-primary bg-primary" />Đang chọn</li>
            <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-line-brand bg-surface-brand" />Đã trả lời</li>
            <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-line bg-surface" />Chưa làm</li>
          </ul>
          <Button disabled={inputsDisabled} onClick={() => session.setShowSubmitDialog(true)}>Nộp bài</Button>
        </section>
      </aside>
      <div className={cn(styles.questions, styles.desk)} role="region" aria-label="Nội dung đề thi" tabIndex={0}>
        <PaperZoom value={zoom} onChange={changeZoom} />
        <AttemptPaper title={title} zoom={zoom} durationMinutes={attempt.mode === 'PRACTICE' ? null : attempt.durationMinutes}
          questions={questions} sections={sections} groups={groups}
          renderQuestion={(question, index) => <PaperQuestion question={question} index={index}
            selectedOptionIds={selectedAnswers[question.id] ?? NO_ANSWER}
            saving={session.savingQuestionIds.has(question.id)} saveFailed={session.failedQuestionIds.has(question.id)}
            disabled={inputsDisabled} register={register} onFocusIndex={setCurrentIndex} onPick={pick} />}
          footer={<div className={styles.endAction}><Button disabled={inputsDisabled} onClick={() => session.setShowSubmitDialog(true)}>Nộp bài</Button></div>} />
      </div>
    </div>
    {session.showSubmitDialog && <SubmitQuizDialog
      unansweredNumbers={questions.flatMap((question, index) => selectedAnswers[question.id] ? [] : [index + 1])}
      totalQuestions={questions.length} submitting={submitting}
      onCancel={() => session.setShowSubmitDialog(false)} onConfirm={session.handleConfirmSubmit} />}
    {holdForFullscreen && <FullscreenGate left={screen.wasFullscreen} onEnter={screen.enter} onExit={onExit} />}
    {leaveGuard.hasPendingAction && <ConfirmDialog title="Rời khỏi bài làm?"
      description={<>
        <span className="block">
          Bạn đã làm <strong>{session.answeredCount}/{questions.length} câu</strong>
          {unanswered > 0 ? <>, còn <strong>{unanswered} câu chưa làm</strong>.</> : '.'}
        </span>
        <span className="mt-2 block">{attempt.deadlineAt
          ? 'Bài chưa nộp và đồng hồ vẫn chạy khi bạn rời đi. Đáp án đã chọn được giữ lại; hết giờ hệ thống sẽ tự nộp bài.'
          : 'Bài chưa nộp. Đáp án đã chọn được giữ lại để bạn quay lại làm tiếp.'}</span>
      </>}
      cancelLabel="Tiếp tục làm bài" confirmLabel="Rời đi" variant="danger"
      onCancel={leaveGuard.cancelDiscard} onConfirm={leaveGuard.confirmDiscard} />}
  </div>
}

export default AttemptWorkspace
