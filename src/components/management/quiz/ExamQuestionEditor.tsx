import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, Trash2 } from '../../console/icons'
import Button from '../../console/button'
import { textareaControlClass } from '../../console/form-field'
import { Checkbox } from '../../tailgrids/core/checkbox'
import { cn } from '../../../lib/cn'
import MathText from '../../ui/MathText'
import { CHOICE_TYPES, QUESTION_TYPE_OPTIONS, type DraftQuestion } from './exam-draft'
import QuestionEditor from '../question/QuestionEditor'

interface CategoryOption {
  id: string
  label: string
}

/**
 * One question of the exam in full, in the panel beside the sheet: text, options, answer and the review flag, with the
 * controls that move or remove it. A question that may not be changed is shown as read.
 */
export default function ExamQuestionEditor({
  question, number, skill, sectionTitle, placement, focusQuestion = false, editable, structureEditable, busy,
  canMoveUp, canMoveDown, categoryOptions, categoriesReady, categoriesLoading,
  onChange, onMove, onDelete, onPrevious, onNext,
}: {
  question: DraftQuestion
  number: number
  skill?: ReactNode
  sectionTitle: string
  placement: boolean
  focusQuestion?: boolean
  /** The content of this question may be changed. */
  editable: boolean
  /** The question may also be moved or removed. */
  structureEditable: boolean
  busy: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  categoryOptions: CategoryOption[]
  categoriesReady: boolean
  categoriesLoading: boolean
  onChange: (update: Partial<DraftQuestion>) => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
  /** Step to the neighbouring question; left out when every question is listed on one page. */
  onPrevious?: (() => void) | null
  onNext?: (() => void) | null
}) {
  const typeLabel = QUESTION_TYPE_OPTIONS.find((option) => option.id === question.questionType)?.label ??
    (question.questionType === 'TRUE_FALSE' ? 'Đúng / sai' : 'Trả lời ngắn')
  const isChoice = CHOICE_TYPES.includes(question.questionType)
  // The explanation is optional for a choice question: it stays folded until there is one or the teacher asks for it.
  const [explaining, setExplaining] = useState(Boolean(question.explanation))
  const article = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!focusQuestion || !editable) return
    const frame = window.requestAnimationFrame(() => article.current?.querySelector<HTMLElement>('textarea, [contenteditable="true"]')?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [editable, focusQuestion])
  const navigation = onPrevious !== undefined && (
    <footer className="flex items-center justify-between gap-3 border-t border-card-border pt-4">
      <Button appearance="outline" onClick={onPrevious ?? undefined} disabled={!onPrevious}><ArrowLeft size={15} />Câu trước</Button>
      <Button appearance="outline" onClick={onNext ?? undefined} disabled={!onNext}>Câu sau<ArrowRight size={15} /></Button>
    </footer>
  )

  if (!editable) return (
    <article aria-label={`Câu ${number}`} className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 text-sm leading-6 text-text-primary sm:px-6">
      {skill}
      <p className="m-0 text-[15px] font-medium whitespace-pre-wrap break-words text-text-primary"><MathText>{question.questionText || 'Chưa có nội dung câu hỏi.'}</MathText></p>
      {question.imageUrl && <img src={question.imageUrl} alt={`Hình minh họa câu ${number}`} className="max-h-80 max-w-full self-start rounded-lg object-contain" />}
      {isChoice && (
        <ul aria-label="Các lựa chọn" className="m-0 flex list-none flex-col gap-2 p-0">
          {question.options.map((option, index) => (
            <li key={index} className={cn('flex min-w-0 items-start gap-3 rounded-lg border px-3 py-2',
              option.correct ? 'border-badge-success-text/30 bg-badge-success-bg' : 'border-card-border')}>
              <span aria-hidden="true" className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold',
                option.correct ? 'bg-badge-success-text text-white' : 'bg-background-gray-secondary text-text-secondary')}>
                {String.fromCharCode(65 + index)}
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                <span className="sr-only">{String.fromCharCode(65 + index)}. </span>
                <MathText>{option.text || '…'}</MathText>{option.correct && <span className="sr-only"> (Đáp án đúng)</span>}
              </span>
              {option.correct && <CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-badge-success-text" />}
            </li>
          ))}
        </ul>
      )}
      {question.explanation && (
        <details className="group rounded-lg bg-background-gray-secondary px-3 py-2 text-text-secondary">
          <summary className="cursor-pointer font-medium text-text-primary">{isChoice ? 'Giải thích' : 'Đáp án / hướng dẫn chấm'}</summary>
          <p className="mt-2 mb-0 whitespace-pre-wrap break-words"><MathText>{question.explanation}</MathText></p>
        </details>
      )}
      {placement && question.categoryId && <p className="m-0 text-xs text-text-tertiary">Môn/nhóm đánh giá: {categoryOptions.find(option => option.id === question.categoryId)?.label ?? 'Môn đã gắn'}</p>}
      {question.needsReview && <p className="m-0 rounded-md bg-badge-warning-bg px-2 py-1 text-xs text-badge-warning-text">Cần rà soát{question.reviewNote ? `: ${question.reviewNote}` : ''}</p>}
      {navigation}
    </article>
  )

  return (
    <article ref={article} aria-label={`Câu ${number}`} className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="ml-auto flex items-center gap-2">
        {structureEditable && (
          <div className="flex gap-1">
            <Button appearance="outline" size="icon" aria-label="Đưa câu hỏi lên" disabled={busy || !canMoveUp} onClick={() => onMove(-1)}><ArrowUp size={14} /></Button>
            <Button appearance="outline" size="icon" aria-label="Đưa câu hỏi xuống" disabled={busy || !canMoveDown} onClick={() => onMove(1)}><ArrowDown size={14} /></Button>
            <Button variant="danger" appearance="ghost" size="icon" aria-label="Xóa câu hỏi" disabled={busy} onClick={onDelete}><Trash2 size={14} /></Button>
          </div>
        )}
        </div>
      </header>
      {skill}

      {!question.editable && (
        <p className="m-0 rounded-lg border border-card-border bg-background-gray-secondary px-3 py-2.5 text-sm text-text-tertiary">{typeLabel} · chỉ xem</p>
      )}

      <QuestionEditor
        value={question} onChange={onChange} disabled={!editable} busy={busy}
        categoryOptions={categoryOptions} categoriesReady={categoriesReady} categoriesLoading={categoriesLoading}
        showCategory={placement} showType={false} showDifficulty={false}
        categoryAriaLabel={`Môn cho câu ${number} trong ${sectionTitle}`}
        explanationOpen={explaining} onExplanationOpenChange={setExplaining}
      >
        {editable && (
          <div className="flex flex-col gap-2">
            <Checkbox isSelected={question.needsReview} onChange={(checked) => onChange({ needsReview: checked })} isDisabled={busy} className="text-sm font-medium text-text-primary">
              Câu hỏi cần rà soát trước khi xuất bản
            </Checkbox>
            {question.needsReview && (
              <textarea
                className={`${textareaControlClass} min-h-11! resize-none field-sizing-content`}
                aria-label="Ghi chú rà soát"
                value={question.reviewNote}
                onChange={(event) => onChange({ reviewNote: event.target.value })}
                placeholder="Ghi chú nội bộ về nội dung cần rà soát"
                disabled={busy}
              />
            )}
          </div>
        )}
      </QuestionEditor>
      {navigation}
    </article>
  )
}
