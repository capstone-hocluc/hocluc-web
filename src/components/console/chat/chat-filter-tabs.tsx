import { cn } from '../../../lib/cn'

/**
 * The row of pill filters over a chat list; one is always chosen. A pill for a request state carries that state's
 * dot, which is what the dots in the list rows refer to.
 *
 * A wide console list keeps the pills on one line and scrolls them sideways; a narrow list that cannot fit them
 * even scrolled, like the student's, passes `wrap` so every pill stays reachable on a second line.
 */
export default function ChatFilterTabs<T extends string>({ tabs, value, onChange, label, wrap = false }: {
  tabs: { id: T; label: string; dot?: string }[]
  value: T
  onChange: (value: T) => void
  label: string
  wrap?: boolean
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex gap-1', wrap ? 'flex-wrap' : 'overflow-x-auto [scrollbar-width:none]')}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-input-primary-focus-border',
            value === tab.id
              ? 'bg-background-gray-secondary text-text-primary'
              : 'text-text-secondary hover:bg-background-gray-secondary hover:text-text-primary'
          )}
        >
          {tab.dot && <span aria-hidden="true" className={cn('size-2 rounded-full', tab.dot)} />}
          {tab.label}
        </button>
      ))}
    </div>
  )
}
