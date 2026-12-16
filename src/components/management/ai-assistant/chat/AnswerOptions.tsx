import type { MouseEvent } from 'react'
import { useAui, useAuiState, type DataMessagePartProps } from '@assistant-ui/react'
import { cn } from '../../../../lib/cn'
import { paper, pressable } from '../../../assistant-ui/elements/console-surfaces'
import { Check, Pencil } from '../../../console/icons'
import { sourceOf } from './assistant-runtime'

const row =
  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm text-text-primary [overflow-wrap:anywhere]'

/** Puts the cursor in the chat's composer, for an answer in the teacher's own words. */
function typeOwnAnswer(event: MouseEvent<HTMLButtonElement>) {
  const root = event.currentTarget.closest('.aui-thread-root') ?? document
  root.querySelector<HTMLTextAreaElement>('.aui-composer-input')?.focus()
}

/** The words of the teacher's turn right after this reply, if there is one. */
function useAnswer() {
  return useAuiState(({ thread, message }) => {
    const at = thread.messages.findIndex((turn) => turn.id === message.id)
    const next = at < 0 ? undefined : thread.messages[at + 1]
    if (next?.role !== 'user') return null
    const text = next.content.find((part) => part.type === 'text')
    return text && 'text' in text ? text.text.trim() : ''
  })
}

/**
 * The answers to a question the assistant asked the teacher, under the question (Elements' `OptionList`): a pick sends
 * it, "Khác…" lets them type another. Once answered, only the pick stays, marked.
 */
export default function AnswerOptions(_: DataMessagePartProps) {
  const aui = useAui()
  const reply = useAuiState(({ message }) => sourceOf(message.metadata.custom))
  const running = useAuiState(({ thread }) => thread.isRunning)
  const answer = useAnswer()
  const options = reply?.suggestions ?? []
  if (!reply || options.length === 0) return null

  if (answer !== null) {
    const picked = options.find((option) => option.trim() === answer)
    if (!picked) return null
    return (
      <div data-slot="option-list" data-state="receipt" aria-label="Câu trả lời đã chọn" className="mt-3">
        <p className={cn(row, 'm-0 w-auto bg-text-primary/[0.04] text-text-secondary dark:bg-text-primary/[0.06]')}>
          <Check size={15} aria-hidden className="shrink-0 text-text-primary" />
          {picked}
        </p>
      </div>
    )
  }

  return (
    <ul data-slot="option-list" data-state="open" aria-label="Chọn câu trả lời" className="mt-3 flex list-none flex-col gap-1.5 p-0">
      {options.map((option, index) => (
        <li key={option}>
          <button
            type="button"
            // Sent through the thread: inside a reply, the composer is the reply's own, not the chat's.
            onClick={() => aui.thread().append({ content: [{ type: 'text', text: option }] })}
            disabled={running}
            style={{ animationDelay: `${index * 50}ms` }}
            className={cn(
              paper,
              pressable,
              row,
              'aui-enter outline-none focus-visible:ring-1 focus-visible:ring-text-primary/25 disabled:cursor-not-allowed disabled:opacity-60'
            )}
          >
            {option}
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={typeOwnAnswer}
          disabled={running}
          className={cn(
            paper,
            pressable,
            row,
            'text-text-tertiary outline-none focus-visible:ring-1 focus-visible:ring-text-primary/25 disabled:cursor-not-allowed disabled:opacity-60'
          )}
        >
          <Pencil size={14} aria-hidden className="shrink-0" />
          Khác…
        </button>
      </li>
    </ul>
  )
}
