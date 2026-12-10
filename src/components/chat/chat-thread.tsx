import type { ReactNode, RefObject } from 'react'
import type { ChatThreadController } from '../../hooks/useChatThreadController'
import { startsNewDay, startsSenderRun } from '../console/chat-format'
import { ChatMessageBubble } from '../console/chat-presentation'
import ChatThreadHeader from '../console/chat/chat-thread-header'
import type { ChatConversation, ChatMessage } from '../../types/chat'
import ChatComposer from './chat-composer'
import ChatContextSnapshot from './chat-context-snapshot'
import type { ChatButton, ChatNotice } from './chat-kit'
import { chatStatusLabels } from './chat-status-labels'

/**
 * The right pane of the chat inbox: the bar over the open conversation, the problem it was raised from, the
 * transcript with its day separators and sender runs, and the composer.
 */
export default function ChatThread({
  active,
  detail,
  detailLoading,
  detailError,
  messages,
  currentUserId,
  scroll,
  content,
  thread,
  headerName,
  headerMeta,
  headerDetails,
  actions,
  onBack,
  canSend,
  blockedReason,
  attachmentsEnabled,
  attachmentsUnavailableLabel,
  onTyping,
  Button,
  Notice,
}: {
  active: boolean
  detail: ChatConversation | null
  detailLoading: boolean
  detailError: string
  messages: ChatMessage[]
  currentUserId: string
  scroll: RefObject<HTMLDivElement | null>
  content: RefObject<HTMLDivElement | null>
  thread: ChatThreadController
  headerName?: string
  headerMeta: (string | undefined)[]
  headerDetails?: ReactNode
  actions?: ReactNode
  onBack: () => void
  canSend: boolean
  blockedReason: string
  attachmentsEnabled: boolean
  attachmentsUnavailableLabel?: string
  onTyping: () => void
  Button: ChatButton
  Notice: ChatNotice
}) {
  return (
    <section
      aria-label="Hội thoại"
      className={`flex min-h-0 min-w-0 flex-col ${active ? 'flex' : 'hidden md:flex'}`}
    >
      {!active ? (
        <div className="flex flex-1 items-center justify-center p-8 text-center text-text-tertiary">
          Chọn một hội thoại để xem tin nhắn.
        </div>
      ) : (
        <>
          <ChatThreadHeader
            name={headerName}
            title={detail?.title || 'Hội thoại'}
            status={detail?.status}
            statusLabel={detail && chatStatusLabels[detail.status]}
            meta={headerMeta}
            details={headerDetails}
            backLabel="Quay lại danh sách hội thoại"
            onBack={onBack}
          >
            {actions}
          </ChatThreadHeader>
          {detailError && (
            <div className="p-4">
              <Notice tone="danger">{detailError}</Notice>
            </div>
          )}
          {detail?.contextSnapshot && <ChatContextSnapshot snapshot={detail.contextSnapshot} />}
          <div
            ref={scroll}
            onScroll={thread.onScroll}
            className="min-h-[240px] flex-1 app-scroll overflow-y-auto p-4 md:min-h-0"
            aria-live="polite"
            aria-busy={detailLoading}
          >
            <div ref={content} className="space-y-4">
              {detailLoading && <p className="text-sm text-text-tertiary">Đang tải tin nhắn…</p>}
              {thread.hasOlder && (
                <Button appearance="outline" size="sm" onClick={thread.loadOlderAtTop}>
                  Tải tin nhắn cũ
                </Button>
              )}
              {messages.map((message, index) => (
                <ChatMessageBubble
                  key={message.id}
                  message={message}
                  outgoing={message.senderId === currentUserId}
                  showDay={startsNewDay(messages, index)}
                  showSender={startsSenderRun(messages, index, currentUserId)}
                  onDownload={(id, name) => {
                    void thread.download(id, name)
                  }}
                />
              ))}
              {!detailLoading && detail && !messages.length && (
                <p className="text-sm text-text-tertiary">Chưa có tin nhắn.</p>
              )}
            </div>
          </div>
          {thread.newMessages && (
            <div className="px-4 pb-2">
              <Button size="sm" appearance="outline" onClick={thread.jumpToLatest}>
                Tin nhắn mới ↓
              </Button>
            </div>
          )}
          {detail && (
            <ChatComposer
              thread={thread}
              canSend={canSend}
              blockedReason={blockedReason}
              attachmentsEnabled={attachmentsEnabled}
              attachmentsUnavailableLabel={attachmentsUnavailableLabel}
              onTyping={onTyping}
              Button={Button}
              Notice={Notice}
            />
          )}
        </>
      )}
    </section>
  )
}
