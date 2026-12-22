import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, CheckCircle2 } from '../console/icons'
import Button from '../ui/Button'
import Notice from '../ui/Notice'
import AttemptPaper from './paper/AttemptPaper'
import PaperZoom from './paper/PaperZoom'
import ReviewPaperQuestion from './paper/ReviewPaperQuestion'
import { savedPaperZoom, savePaperZoom } from './paper/paper-zoom'
import { reviewVerdict, type ReviewVerdict } from './paper/review-verdict'
import type { QuizDetail, QuizAttemptSummary, QuizQuestion, QuizReview, QuizReviewRewatch } from '../../services/assessmentService'
import { bySequence } from '../../lib/sequence'
import { cn } from '../../lib/cn'
import { formatTimeSpent } from '../../lib/formatTimeSpent'
import { formatDateTime } from '../../lib/courseFormat'
import { quizTypeLabel } from '../../lib/quiz-types'
import styles from './AssessmentWorkspace.module.css'
import reviewStyles from './ReviewWorkspace.module.css'

type Filter = 'all' | ReviewVerdict
const labels: Record<Filter, string> = { all: 'Tất cả', correct: 'Đúng', incorrect: 'Sai', unanswered: 'Chưa trả lời' }

/** A graded attempt read back on the paper it was taken on: the score and the filters on the left, the marked paper on the right. */
export default function ReviewWorkspace({ quiz, result, review, answersHidden, reviewFailed, onRetry, onBack, backLabel, onOpenCompetency, onRewatch }: {
  quiz: QuizDetail; result: QuizAttemptSummary; review: QuizReview | null; answersHidden: boolean; reviewFailed: boolean;
  onRetry: () => void; onBack: () => void; backLabel: string; onOpenCompetency?: (courseId: string) => void;
  onRewatch?: (rewatch: QuizReviewRewatch) => void;
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const [activeId, setActiveId] = useState('')
  const [zoom, setZoom] = useState(savedPaperZoom)
  const refs = useRef(new Map<string, HTMLDivElement>())
  const questions = useMemo(() => bySequence(review?.questions ?? []), [review])
  // The paper's parts and passages come with the quiz; each graded question takes its place among them.
  const paper = useMemo(() => {
    const layout = new Map((quiz.questions ?? []).map(question => [question.id, question]))
    const byId = new Map(questions.map(question => [question.questionId, question]))
    const numbers = new Map(questions.map((question, index) => [question.questionId, index + 1]))
    const sheet: QuizQuestion[] = questions.map(question => ({
      id: question.questionId, sequence: question.sequence, questionText: question.questionText,
      questionType: question.questionType ?? 'SINGLE_CHOICE', imageUrl: question.imageUrl,
      categoryId: question.categoryId, categoryName: question.categoryName,
      sectionId: layout.get(question.questionId)?.sectionId ?? null, groupId: layout.get(question.questionId)?.groupId ?? null,
      options: [],
    }))
    return { byId, numbers, sheet }
  }, [quiz.questions, questions])

  const counts: Record<Filter, number> = { all: questions.length, correct: 0, incorrect: 0, unanswered: 0 }
  questions.forEach(question => { counts[reviewVerdict(question)] += 1 })
  const visible = paper.sheet.filter(question => filter === 'all' || reviewVerdict(paper.byId.get(question.id)!) === filter)
  const active = visible.some(question => question.id === activeId) ? activeId : visible[0]?.id
  const goToQuestion = (id: string) => {
    setActiveId(id)
    const target = refs.current.get(id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  const changeZoom = (next: number) => {
    setZoom(next)
    savePaperZoom(next)
  }
  const spent = formatTimeSpent(result.timeSpentSeconds)

  return <div className={styles.attempt}>
    <header className={styles.attemptHeader}><h1>{quiz.title}</h1><Button appearance="outline" size="sm" onClick={onBack}><ArrowLeft size={16} />{backLabel}</Button></header>
    <div className={styles.attemptGrid}>
      <aside className={styles.controls} aria-label="Kết quả và danh sách câu hỏi">
        <section className={reviewStyles.summary} aria-label="Kết quả bài kiểm tra">
          <p className={reviewStyles.kind}>{quizTypeLabel(quiz.type)} · Lần làm {result.attemptNumber}{result.mode === 'PRACTICE' ? ' · Luyện tập' : result.mode === 'EXAM' ? ' · Thi chính thức' : ''}</p>
          <strong className={reviewStyles.score}>{result.percentage}%</strong>
          {result.maxScore != null && <p className={reviewStyles.points}>Điểm: {result.score}/{result.maxScore}</p>}
          {result.passed != null && <p>Kết quả: {result.passed ? 'Đạt' : 'Chưa đạt'}</p>}
          <p>Thời gian làm bài: {spent}</p>
          {result.submittedAt && <p>Đã nộp: {formatDateTime(result.submittedAt)}</p>}
        </section>
        {review && <section className={styles.navigator} aria-label="Điều hướng xem lại bài">
          <div role="group" aria-label="Lọc câu hỏi xem lại" className={reviewStyles.filters}>
            {(Object.keys(labels) as Filter[]).map(key => <button key={key} type="button" data-verdict={key} aria-pressed={filter === key}
              onClick={() => { setFilter(key); setActiveId('') }}>{labels[key]}<span>{counts[key]}</span></button>)}
          </div>
          <nav className={reviewStyles.numbers} aria-label="Danh sách câu hỏi">{visible.map(question => {
            const status = reviewVerdict(paper.byId.get(question.id)!)
            const number = paper.numbers.get(question.id)
            return <button type="button" key={question.id} aria-label={`Câu ${number}, ${labels[status]}`} aria-current={active === question.id ? 'step' : undefined}
              data-verdict={status} onClick={() => goToQuestion(question.id)}>{number}</button>
          })}</nav>
        </section>}
        {quiz.type === 'PLACEMENT' && quiz.sectionCourseId && onOpenCompetency && <Button size="sm" appearance="outline" onClick={() => onOpenCompetency(quiz.sectionCourseId!)}>Xem đánh giá năng lực</Button>}
        {quiz.type === 'PLACEMENT' && !quiz.sectionCourseId && <p className={reviewStyles.note}>Đề này không gắn với khóa học. Kết quả được lưu trong lịch sử của đề, không cộng vào đánh giá năng lực theo khóa.</p>}
      </aside>
      <section className={cn(styles.questions, styles.desk)} aria-label="Nội dung xem lại bài" tabIndex={0}>
        {answersHidden && <div className={reviewStyles.unavailable}><CheckCircle2 size={32} /><h2 className="text-lg font-bold">Bài làm đã được chấm</h2><p className="text-sm text-text-secondary">Bài kiểm tra này không hiển thị đáp án sau khi nộp.</p></div>}
        {reviewFailed && <Notice tone="warning">Không thể tải chi tiết đáp án.<Button size="sm" appearance="outline" onClick={onRetry}>Thử lại</Button></Notice>}
        {review && visible.length === 0 && <p className="py-8 text-center text-sm text-text-secondary">Không có câu hỏi trong mục này.</p>}
        {review && visible.length > 0 && <>
          <PaperZoom value={zoom} onChange={changeZoom} />
          <AttemptPaper title={quiz.title} zoom={zoom} questions={visible} numbers={paper.numbers} sections={quiz.sections} groups={quiz.groups}
            meta={filter === 'all' ? `Bài làm lần ${result.attemptNumber} · ${questions.length} câu` : `${labels[filter]}: ${visible.length}/${questions.length} câu`}
            renderQuestion={question => <div className={reviewStyles.question} tabIndex={-1} onFocusCapture={() => setActiveId(question.id)}
              ref={element => { if (element) refs.current.set(question.id, element); else refs.current.delete(question.id) }}>
              <ReviewPaperQuestion question={paper.byId.get(question.id)!} number={paper.numbers.get(question.id)!} onRewatch={onRewatch} />
            </div>} />
        </>}
      </section>
    </div>
  </div>
}
