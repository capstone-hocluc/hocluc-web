import { useState } from 'react'
import { useAui, useAuiState, type DataMessagePartProps } from '@assistant-ui/react'
import { cn } from '../../../../lib/cn'
import { paper, pressable } from '../../../assistant-ui/elements/console-surfaces'
import { Check } from '../../../console/icons'
import { sourceOf } from './assistant-runtime'
import { answerText, pickedIn } from './answer-options'
import OwnAnswerRow from './OwnAnswerRow'

const row =
  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm text-text-primary [overflow-wrap:anywhere]'
const choice = cn(
  paper,
  pressable,
  row,
  'aui-enter outline-none focus-visible:ring-1 focus-visible:ring-text-primary/25 disabled:cursor-not-allowed disabled:opacity-60'
)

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
 * The answers to a question the assistant asked the teacher, under the question (Elements' `OptionList`). One answer:
 * a pick sends it. Several: they are ticked and sent together. "Khác…" opens a box for the teacher's own words. Once
 * answered, only the picks stay, marked. The answer the assistant recommends, first, carries "Đề xuất" and why.
 */
export default function AnswerOptions(_: DataMessagePartProps) {
  const aui = useAui()
  const reply = useAuiState(({ message }) => sourceOf(message.metadata.custom))
  const running = useAuiState(({ thread }) => thread.isRunning)
  const answer = useAnswer()
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set())
  const [own, setOwn] = useState('')
  const options = reply?.suggestions ?? []
  const multiple = reply?.asksMultiple === true
  // The assistant put the answer it recommends first.
  const recommended = reply?.asksRecommended === true
  if (!reply || options.length === 0) return null

  if (answer !== null) {
    const chosen = pickedIn(options, answer, multiple)
    if (chosen.length === 0) return null
    return (
      <ul data-slot="option-list" data-state="receipt" aria-label="Câu trả lời đã chọn" className="mt-3 flex list-none flex-col gap-1.5 p-0">
        {chosen.map((option) => (
          <li key={option} className={cn(row, 'w-auto bg-text-primary/[0.04] text-text-secondary dark:bg-text-primary/[0.06]')}>
            <Check size={15} aria-hidden className="shrink-0 text-text-primary" />
            {option}
          </li>
        ))}
      </ul>
    )
  }

  // Sent through the thread: inside a reply, the composer is the reply's own, not the chat's.
  const send = (text: string) => {
    if (text) aui.thread().append({ content: [{ type: 'text', text }] })
  }
  const toggle = (option: string) =>
    setPicked((before) => {
      const next = new Set(before)
      if (!next.delete(option)) next.add(option)
      return next
    })
  const together = answerText(options, picked, own)

  return (
    <div data-slot="option-list" data-state="open" className="mt-3">
      <ul aria-label="Chọn câu trả lời" className="m-0 flex list-none flex-col gap-1.5 p-0">
        {options.map((option, index) => {
          const ticked = picked.has(option)
          return (
            <li key={option}>
              <button
                type="button"
                {...(multiple ? { role: 'checkbox', 'aria-checked': ticked } : {})}
                onClick={() => (multiple ? toggle(option) : send(option))}
                disabled={running}
                style={{ animationDelay: `${index * 50}ms` }}
                className={cn(choice, ticked && 'border-text-primary/40')}
              >
                {multiple && (
                  <span
                    aria-hidden
                    className={cn(
                      'inline-flex size-4 shrink-0 items-center justify-center rounded border transition-colors',
                      ticked ? 'border-text-primary bg-text-primary text-card-background' : 'border-text-tertiary/60'
                    )}
                  >
                    {ticked && <Check size={11} strokeWidth={3} />}
                  </span>
                )}
                {index === 0 && recommended ? (
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex min-w-0 items-start justify-between gap-2">
                      <span className="min-w-0">{option}</span>
                      <span className="shrink-0 rounded-full bg-badge-info-bg px-2 py-px text-[11px] font-semibold text-badge-info-text">
                        Đề xuất
                      </span>
                    </span>
                    {reply.recommendReason && (
                      <span className="text-xs text-text-tertiary">{reply.recommendReason}</span>
                    )}
                  </span>
                ) : (
                  option
                )}
              </button>
            </li>
          )
        })}
        <li>
          <OwnAnswerRow
            row={row}
            disabled={running}
            value={own}
            onChange={setOwn}
            onSend={() => send(multiple ? together : own.trim())}
            sendButton={!multiple}
          />
        </li>
      </ul>
      {multiple && (
        <div className="mt-2 flex items-center justify-end gap-2.5">
          <span className="text-xs text-text-tertiary tabular-nums">{picked.size}/{options.length} đã chọn</span>
          <button
            type="button"
            onClick={() => send(together)}
            disabled={running || !together}
            className="cursor-pointer rounded-lg bg-text-primary px-3 py-1.5 text-[13px] font-medium text-card-background transition-opacity disabled:cursor-not-allowed disabled:opacity-30"
          >
            Gửi lựa chọn
          </button>
        </div>
      )}
    </div>
  )
}
