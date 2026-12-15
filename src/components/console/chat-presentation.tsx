import { Fragment } from 'react'
import { cn } from '../../lib/cn'
import { Avatar, AvatarFallback } from '../tailgrids/core/avatar'
import { FileText } from './icons'
import { chatClock, chatDay } from './chat-format'
import type { ChatMessage } from '../../types/chat'
import MathText from '../ui/MathText'

export function ChatAvatar({ name, small = false }: { name: string; small?: boolean }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(-2).map(part => Array.from(part)[0]).join('') || '?'
  return <Avatar size={small ? 'sm' : 'md'} aria-hidden="true">
    <AvatarFallback className="bg-background-gray-secondary text-text-secondary">{initials}</AvatarFallback>
  </Avatar>
}

/** One message: the other side's on the left in grey, the reader's own on the right in the brand colour. */
export function ChatMessageBubble({ message, outgoing, showDay, showSender, onDownload }: {
  message: ChatMessage
  outgoing: boolean
  showDay: boolean
  /** The sender's name goes over the first of their messages in a run, not over each one. */
  showSender: boolean
  onDownload: (id: string, name: string) => void
}) {
  const day = showDay ? chatDay(message.createdAt) : ''
  const time = chatClock(message.createdAt)
  return <Fragment>
    {day && <p className="py-2 text-center text-xs font-medium text-text-tertiary">{day}</p>}
    <article data-chat-direction={outgoing ? 'outgoing' : 'incoming'} className={cn('flex max-w-full flex-col', outgoing ? 'items-end' : 'items-start')}>
      {showSender && <p className="mb-1 max-w-full truncate px-1 text-xs font-medium text-text-secondary">{message.senderName}</p>}
      <div className={cn('max-w-[85%] min-w-0 rounded-2xl px-4 py-2.5 text-left sm:max-w-[72%]', outgoing ? 'rounded-br-md bg-button-primary-background text-button-primary-text' : 'rounded-bl-md bg-background-gray-secondary text-text-primary')}>
        {message.body && <div className="text-sm leading-relaxed break-words whitespace-pre-wrap [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden"><MathText>{message.body}</MathText></div>}
        {message.attachments.map(file => <button type="button" key={file.id} aria-label={file.name} onClick={() => onDownload(file.id, file.name)}
          className={cn('mt-2 flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm hover:underline focus-visible:outline-2 focus-visible:outline-current', outgoing ? 'border-current/30' : 'border-card-border')}>
          <FileText size={20} aria-hidden="true" className="shrink-0" /><span className="min-w-0 break-all">{file.name}</span>
        </button>)}
      </div>
      {time && <time dateTime={message.createdAt} className="mt-1 px-1 text-xs text-text-tertiary tabular-nums">{time}</time>}
    </article>
  </Fragment>
}
