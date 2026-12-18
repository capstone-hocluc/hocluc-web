import { useAuiState, type DataMessagePartProps } from '@assistant-ui/react'
import { cn } from '../../../../lib/cn'
import { paper, pressable } from '../../../assistant-ui/elements/console-surfaces'
import { AlertTriangle } from '../../../console/icons'
import { sourceOf } from './assistant-runtime'
import { useChatActions } from './chat-actions'

/**
 * The questions a reply says the teacher should check, by the number the sheet prints: a click shows the question on
 * the sheet. Those the run added when the page saw it, else every question of the exam still marked.
 */
export default function ReviewQuestions(_: DataMessagePartProps) {
  const reply = useAuiState(({ message }) => sourceOf(message.metadata.custom))
  const { reviewQuestions, onShowQuestion } = useChatActions()
  if (!reply || !reviewQuestions?.length || !onShowQuestion) return null
  const added = reply.addedItemIds ? new Set(reply.addedItemIds) : null
  const shown = added ? reviewQuestions.filter((question) => added.has(question.id)) : reviewQuestions
  if (shown.length === 0) return null
  return (
    <div className="mt-3">
      <p className="m-0 mb-1.5 flex items-center gap-1.5 text-xs font-medium text-text-tertiary">
        <AlertTriangle size={13} aria-hidden className="shrink-0" />
        Cần xem lại
      </p>
      <ul aria-label="Câu cần xem lại" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {shown.map((question) => (
          <li key={question.id}>
            <button
              type="button"
              onClick={() => onShowQuestion(question.id)}
              className={cn(
                paper,
                pressable,
                'rounded-full px-3 py-1 text-[13px] font-medium text-text-primary outline-none hover:-translate-y-px focus-visible:ring-1 focus-visible:ring-text-primary/25'
              )}
            >
              Câu {question.number}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
