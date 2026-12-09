import { cn } from '../../../lib/cn'
import { HocLucAiMark } from './hocluc-ai-mark'

/** The assistant's own mark opens and closes its chat; open, the button holds a soft wash of the mark's colours, with no edge. */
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
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-input-primary-focus-border disabled:cursor-not-allowed disabled:opacity-50',
        pressed
          ? 'bg-linear-to-br from-blue-500/12 via-violet-500/12 to-fuchsia-500/12'
          : 'hover:bg-background-gray-secondary'
      )}
    >
      <HocLucAiMark className="size-6" />
    </button>
  )
}
