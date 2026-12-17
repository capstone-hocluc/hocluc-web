import { useAuiState, type DataMessagePartProps } from '@assistant-ui/react'
import { cn } from '../../../../lib/cn'
import { paper, pressable } from '../../../assistant-ui/elements/console-surfaces'
import { Repeat2 } from '../../../console/icons'
import { sourceOf } from './assistant-runtime'
import { useChatActions } from './chat-actions'

/**
 * The questions a reply's run rewrote, by the number the sheet prints: a click shows each beside the words it had
 * before. Only those still on the exam and still holding their earlier words.
 */
export default function ChangedQuestions(_: DataMessagePartProps) {
  const reply = useAuiState(({ message }) => sourceOf(message.metadata.custom))
  const { changedQuestions, onShowChanges } = useChatActions()
  if (!reply?.changedItems?.length || !changedQuestions?.length || !onShowChanges) return null
  const rewritten = new Set(reply.changedItems)
  const shown = changedQuestions.filter((question) => rewritten.has(question.id))
  if (shown.length === 0) return null
  const ids = shown.map((question) => question.id)
  return (
    <div className="mt-3">
      <p className="m-0 mb-1.5 flex items-center gap-1.5 text-xs font-medium text-text-tertiary">
        <Repeat2 size={13} aria-hidden className="shrink-0" />
        Xem thay đổi
      </p>
      <ul aria-label="Câu đã viết lại" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {shown.map((question) => (
          <li key={question.id}>
            <button
              type="button"
              aria-label={`So câu ${question.number} với bản cũ`}
              onClick={() => onShowChanges(ids, question.id)}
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
