import { useState } from 'react'
import { cn } from '../../../../lib/cn'
import { paper, pressable } from '../../../assistant-ui/elements/console-surfaces'
import { ArrowUp, Pencil } from '../../../console/icons'

/**
 * "Khác…" of an option list: a click opens a box in its place for the teacher's own answer. Alone, Enter sends it;
 * with several picks, the words go with them (`onChange`), and Enter sends all.
 */
export default function OwnAnswerRow({ row, disabled, value, onChange, onSend, sendButton = true }: {
  /** The classes every row of the list shares. */
  row: string
  disabled: boolean
  value: string
  onChange: (value: string) => void
  onSend: () => void
  /** Its own send button; without it (the list sends the picks) only Enter sends. */
  sendButton?: boolean
}) {
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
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
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim() && !disabled) onSend()
      }}
      className={cn(paper, row, 'py-1 pr-1 focus-within:border-input-primary-focus-border')}
    >
      <Pencil size={14} aria-hidden className="shrink-0 text-text-tertiary" />
      <input
        autoFocus
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          onChange('')
          setOpen(false)
        }}
        disabled={disabled}
        aria-label="Câu trả lời khác"
        placeholder="Câu trả lời của thầy cô"
        className="min-w-0 flex-1 border-0 bg-transparent py-1 text-sm text-text-primary outline-none placeholder:text-text-tertiary"
      />
      {sendButton && (
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          aria-label="Gửi câu trả lời"
          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md bg-text-primary text-card-background transition-opacity disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ArrowUp size={14} aria-hidden />
        </button>
      )}
    </form>
  )
}
