import { useEffect, useRef, useState, type ReactNode } from 'react'
import Button from '../../../console/button'
import ConsoleDialog from '../../../console/dialog'
import Status from '../../../console/status'
import { ChevronLeft, ChevronRight } from '../../../console/icons'
import MathText from '../../../ui/MathText'
import BankLabelPath from '../../question-bank/bank-label-path'
import QuestionPaperView from '../../question-bank/QuestionPaperView'
import { chartAlt, chartImageSrc } from '../../exam-doc/chart-svg'
import { DIFFICULTY_LABELS, solutionOf, type ExamPaperQuestion } from '../exam-format'
import ExamFigure from '../ExamFigure'
import { ConsoleSubTabsList, ConsoleSubTabsTrigger, ConsoleTabs } from '../../../console/tabs'
import QuestionVersionDiff from './QuestionVersionDiff'
import ReviewComment from './ReviewComment'
import type { ReviewFix } from './use-review-queue'

const SOURCE_LABELS = { ai: 'AI soạn', bank: 'Từ ngân hàng', manual: 'Tự soạn' } as const

export interface ExamQuestionReview {
  /** The questions to page through, in the order the sheet prints them. */
  ids: readonly string[]
  numberOf: ReadonlyMap<string, number>
  /** The question shown first. */
  startId: string
  /** Opens on the comparison with the words a rewritten question had before. */
  compare?: boolean
}

/**
 * One exam question at a time, laid out as the question bank shows a question: the paper, its answer and solution,
 * what the check said, and its label beside. Pages through the exam before it is saved.
 */
export default function ExamQuestionReviewDialog({
  review,
  questions,
  fixOf,
  patternPickerOf,
  onClose,
  onApprove,
  onSave,
}: {
  review: ExamQuestionReview
  questions: readonly ExamPaperQuestion[]
  fixOf: (id: string) => ReviewFix
  /** The closest patterns to pick for a question held back by its pattern; null for any other. */
  patternPickerOf: (question: ExamPaperQuestion, number: number) => ReactNode
  onClose: () => void
  onApprove: (question: ExamPaperQuestion, number: number, note: string) => void
  /** Goes on to "Lưu đề"; absent when the viewer may not save. */
  onSave?: () => void
}) {
  const byId = new Map(questions.map((question) => [question.id, question]))
  const ids = review.ids.filter((id) => byId.has(id))
  // The question shown stays the one shown when a question before it leaves the exam; `index` is where it was.
  const [current, setCurrent] = useState(() => ({ id: review.startId, index: Math.max(0, ids.indexOf(review.startId)) }))
  const [view, setView] = useState<'now' | 'compare'>(review.compare ? 'compare' : 'now')
  const found = ids.indexOf(current.id)
  const at = found >= 0 ? found : Math.min(current.index, Math.max(0, ids.length - 1))
  const show = (index: number) => setCurrent({ id: ids[index], index })
  const question = byId.get(ids[at] ?? '')
  const number = question ? (review.numberOf.get(question.id) ?? at + 1) : 0
  const fix = question ? fixOf(question.id) : null
  const waits = fix !== null && fix.queued !== null
  const pattern = question?.patternName ?? question?.patternCode ?? null
  const previous = question?.previous ?? null
  // A question the AI never rewrote has nothing to compare.
  const showing = previous ? view : 'now'
  // Another question starts at its top, not where the last one was scrolled to.
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start' })
  }, [question?.id])
  const correct = question?.options.filter((option) => option.correct).map((option) => option.label).join(', ') ?? ''

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      maxWidth={1120}
      height={820}
      title={question ? `Câu ${number}` : 'Câu hỏi'}
      footer={
        <>
          {onSave && (
            <Button appearance="outline" className="mr-auto" onClick={onSave}>
              Lưu đề
            </Button>
          )}
          <Button appearance="ghost" aria-label="Câu trước" disabled={at === 0} onClick={() => show(at - 1)}>
            <ChevronLeft size={16} aria-hidden />
            Câu trước
          </Button>
          <span className="min-w-16 self-center text-center text-sm text-text-tertiary tabular-nums" aria-live="polite">
            {ids.length > 0 ? `${at + 1} / ${ids.length}` : '0 / 0'}
          </span>
          <Button appearance="ghost" aria-label="Câu sau" disabled={at >= ids.length - 1} onClick={() => show(at + 1)}>
            Câu sau
            <ChevronRight size={16} aria-hidden />
          </Button>
        </>
      }
    >
      {question ? (
        <div ref={top} className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            {waits ? (
              <Status tone="info">Chờ AI sửa</Status>
            ) : (
              question.needsReview && <Status tone="warning">Cần duyệt</Status>
            )}
            <Status tone="neutral">Độ khó: {DIFFICULTY_LABELS[question.difficulty]}</Status>
            <Status tone="neutral">{SOURCE_LABELS[question.source]}</Status>
            {question.source === 'bank' && question.sourceTitle && (
              <span className="text-xs text-text-tertiary">{question.sourceTitle}</span>
            )}
            {previous && (
              <ConsoleTabs value={showing} onValueChange={(value) => setView(value as 'now' | 'compare')} className="ml-auto">
                <ConsoleSubTabsList aria-label="Xem câu">
                  <ConsoleSubTabsTrigger value="now">Câu hiện tại</ConsoleSubTabsTrigger>
                  <ConsoleSubTabsTrigger value="compare">So với bản cũ</ConsoleSubTabsTrigger>
                </ConsoleSubTabsList>
              </ConsoleTabs>
            )}
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex min-w-0 flex-col gap-5">
              {showing === 'compare' && previous ? (
                <QuestionVersionDiff
                  before={previous}
                  after={{ prompt: question.prompt, passage: question.passage, options: question.options, solution: solutionOf(question.method, question.explanation) }}
                />
              ) : (
                <>
                  <QuestionPaperView
                    question={{
                      number,
                      passage: question.passage,
                      passageImageUrl: question.passageImageUrl,
                      text: question.prompt,
                      imageUrl: question.imageUrl,
                      options: question.options,
                    }}
                    figure={question.chart && <ExamFigure src={chartImageSrc(question.chart)} alt={chartAlt(question.chart)} />}
                  />
                  <section aria-label="Đáp án" className="flex flex-col gap-2 text-sm">
                    <h3 className="m-0 text-sm font-semibold text-text-primary">Đáp án{correct ? `: ${correct}` : ''}</h3>
                    {question.method && (
                      <p className="m-0 whitespace-pre-wrap break-words text-text-primary">
                        <MathText>{question.method}</MathText>
                      </p>
                    )}
                    {question.explanation && (
                      <p className="m-0 whitespace-pre-wrap break-words text-text-primary">
                        <MathText>{question.explanation}</MathText>
                      </p>
                    )}
                  </section>
                </>
              )}
              {fix && (waits || question.needsReview || question.reasons.length > 0) && (
                <ReviewComment
                  key={question.id}
                  reasons={question.reasons}
                  patternPicker={patternPickerOf(question, number)}
                  fix={fix}
                  onApprove={(note) => onApprove(question, number, note)}
                />
              )}
            </div>
            <aside className="min-w-0" aria-label="Phân loại câu hỏi">
              <section aria-label="Phân loại" className="flex flex-col gap-4 rounded-xl border border-card-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="m-0 text-sm font-semibold text-text-primary">Phân loại</h3>
                  {!pattern && <Status tone="warning">Chưa thêm nhãn</Status>}
                </div>
                {pattern && (
                  <BankLabelPath
                    subjectId={null}
                    steps={[{ kind: 'patterns', term: 'Dạng câu', code: question.patternCode, name: question.patternName }]}
                  />
                )}
              </section>
            </aside>
          </div>
        </div>
      ) : (
        <p className="m-0 text-sm text-text-tertiary">Câu này không còn trong đề.</p>
      )}
    </ConsoleDialog>
  )
}
