import { Check } from 'lucide-react'
import { cn } from '../../../../lib/cn'
import MathText from '../../../ui/MathText'
import type { ExamPaperQuestion } from '../../ai-assistant/exam-format'
import { optionColumns } from '../paper-layout'

// Short options share a line, as on the printed paper, so each question takes as few lines as it can.
const COLUMNS = { 4: 'sm:grid-cols-4', 2: 'sm:grid-cols-2', 1: 'grid-cols-1' } as const

/** A question in the list: its number, text, picture and options, the correct ones marked. */
export default function QuizQuestionCell({ question, number }: { question: ExamPaperQuestion; number: number }) {
  return (
    <div className="flex min-w-0 gap-3">
      <span className="w-16 shrink-0 font-semibold text-text-primary tabular-nums">Câu {number}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="m-0 whitespace-pre-wrap break-words text-text-primary"><MathText>{question.prompt}</MathText></p>
        {question.imageUrl && <img src={question.imageUrl} alt={`Hình minh họa câu ${number}`} className="max-h-48 max-w-full self-start object-contain" />}
        {question.options.length > 0 && (
          <ul className={cn('m-0 grid list-none gap-x-4 gap-y-1 p-0', COLUMNS[optionColumns(question.options)])}>
            {question.options.map((option) => (
              <li key={option.id} className={cn('flex min-w-0 items-start gap-1.5 rounded-md px-2 py-0.5', option.correct && 'bg-badge-success-bg font-medium text-badge-success-text')}>
                <strong className="shrink-0">{option.label}.</strong>
                <span className="min-w-0 break-words"><MathText>{option.text}</MathText></span>
                {option.correct && <><Check size={16} aria-hidden="true" className="mt-1.5 ml-auto shrink-0" /><span className="sr-only">(đáp án đúng)</span></>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
