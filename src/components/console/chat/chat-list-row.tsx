import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import type { ChatStatus } from '../../../types/chat'
import { chatRowTime, chatStatusDot } from '../chat-format'
import { ChatAvatar } from '../chat-presentation'

/**
 * One conversation in a chat list, two lines as in the NextAdmin chats inbox: who and when, then what it is about.
 * The dot before the second line is the request's state (the filters over the list name each colour); `trailing`
 * holds what needs a look, such as an unread count or who is in charge.
 *
 * `avatar` names whose initials the row leads with when that is not the row's own subject: a student lists their
 * questions, so the face is the mentor's while the first line is the question.
 */
export default function ChatListRow({ name, avatar, updatedAt, line, status, statusLabel, active, trailing, onSelect }: {
  name: string
  avatar?: string
  updatedAt: string
  line: string
  status: ChatStatus
  statusLabel: string
  active: boolean
  trailing?: ReactNode
  onSelect: () => void
}) {
  const time = chatRowTime(updatedAt)
  return (
    <button
      type="button"
      data-chat-row=""
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-background-gray-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-input-primary-focus-border',
        active && 'bg-background-gray-secondary'
      )}
    >
      <ChatAvatar name={avatar ?? name} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="truncate text-sm font-semibold text-text-primary">{name}</span>
          {time && (
            <time dateTime={updatedAt} className="shrink-0 text-xs text-text-tertiary tabular-nums">
              · {time}
            </time>
          )}
        </span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-text-tertiary">
          <span
            role="img"
            aria-label={statusLabel}
            title={statusLabel}
            className={cn('size-2 shrink-0 rounded-full', chatStatusDot[status])}
          />
          <span className="truncate">{line}</span>
        </span>
      </span>
      {trailing}
    </button>
  )
}
