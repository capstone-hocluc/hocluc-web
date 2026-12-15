import type { ReactNode } from 'react'

/**
 * The message box of a console chat, as in the NextAdmin chats page: a grey tray with the tools on top and the
 * writing area set into it, the send button in the area's corner.
 */
export default function ChatComposerBox({ tools, hint, field, action }: {
  tools?: ReactNode
  hint: string
  field: ReactNode
  action: ReactNode
}) {
  return (
    <div className="rounded-xl bg-background-gray-secondary p-1.5">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 px-2">
        {tools}
        <p className="py-1.5 text-xs text-text-tertiary">{hint}</p>
      </div>
      <div className="rounded-lg border border-card-border bg-card-background transition-colors focus-within:border-input-primary-focus-border">
        {field}
        <div className="flex justify-end px-2 pb-2">{action}</div>
      </div>
    </div>
  )
}
