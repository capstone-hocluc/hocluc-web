import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import type { ChatStatus } from '../../../types/chat'
import Button from '../button'
import { chatStatusDot } from '../chat-format'
import { ChatAvatar } from '../chat-presentation'
import { ArrowLeft } from '../icons'

/**
 * The bar over an open conversation: whose it is, what it is about and its state, with the screen's actions on the
 * right. On a phone the list and the conversation take turns, so the bar starts with the way back to the list.
 *
 * `details` carries what only one side needs under that line, such as the student's mentor availability and what
 * the question cost in Star.
 */
export default function ChatThreadHeader({ name, title, status, statusLabel, meta = [], details, backLabel, onBack, children }: {
  name?: string
  title: string
  status?: ChatStatus
  statusLabel?: string
  meta?: (string | undefined)[]
  details?: ReactNode
  backLabel: string
  onBack: () => void
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border px-4 py-3.5 sm:px-5">
      <div className={cn('flex min-w-0 gap-3', details ? 'items-start' : 'items-center')}>
        <Button
          appearance="ghost"
          size="icon"
          aria-label={backLabel}
          className={cn('md:hidden', details && 'mt-0.5')}
          onClick={onBack}
        >
          <ArrowLeft size={18} />
        </Button>
        {name && <ChatAvatar name={name} />}
        <div className="min-w-0">
          <h2 className="line-clamp-2 text-base font-semibold break-words text-text-primary">{title}</h2>
          {status && (
            <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-text-tertiary">
              <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', chatStatusDot[status])} />
              <span className="truncate">{[statusLabel, ...meta].filter(Boolean).join(' · ')}</span>
            </p>
          )}
          {details}
        </div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
