import { HocLucAiMark } from './hocluc-ai-mark'

/** The assistant's own mark, bare, opens and closes its chat. */
export default function AiToggleButton({ pressed, onToggle, label = 'Hỏi AI', disabled = false }: {
  pressed: boolean
  onToggle: () => void
  label?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-opacity outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-input-primary-focus-border disabled:cursor-not-allowed disabled:opacity-50"
    >
      <HocLucAiMark className="size-8" />
    </button>
  )
}
