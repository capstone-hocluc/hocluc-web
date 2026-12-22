import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import type { AssistantRuntime } from '@assistant-ui/react'
import type { useAiAssistant } from '../../../hooks/useAiAssistant'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import { SheetContent, SheetOverlay, SheetTitle } from '../../tailgrids/core/sheet'
import ChatPanel from './ChatPanel'
import { AssistantChatProvider } from './chat/AssistantChatProvider'
import { ChatActionsProvider } from './chat/ChatActionsProvider'
import type { ChatActions } from './chat/chat-actions'
import type { Suggestion } from './StarterSuggestions'

interface Props {
  /** The assistant of the screen this dock sits in (`useAiAssistant` with an embedded scope). */
  chat: ReturnType<typeof useAiAssistant>
  open: boolean
  /** Beside the screen's content; otherwise a sheet over it. */
  docked: boolean
  /** The screen is saving or loading: nothing is sent meanwhile. */
  busy: boolean
  greeting: string
  /** Starters of the screen, in place of the composer's; a quiz names no subject, the quiz carries it. */
  starters?: Suggestion[]
  /** The composer's example request, in place of the composer's. */
  placeholder?: string
  /** What the screen does with the questions the assistant wrote, under the chat. */
  footer?: ReactNode
  /** The files of the exam and its answer key, where the screen has a sheet they come from. */
  actions?: Pick<ChatActions, 'onDownload' | 'onAnswerKey'>
  /** The docked panel's own box: its width and edges. */
  dockedClassName: string
  onClose: () => void
  /** Another conversation is about to be opened from the list. */
  onSelectConversation?: (id: string) => void
}

/**
 * The AI assistant's chat inside another screen (the quiz editor, the question bank's editor): the same chat box, its
 * list of conversations. A set of questions the assistant hands over is composed as soon as its turn is over, with no
 * dialog: anything the assistant needs to know it asks in the chat. Only a set that would replace the questions the
 * conversation already holds waits for the teacher to agree. What happens to the questions it writes is the screen's
 * own (`footer`).
 */
export default function EmbeddedAssistantDock({
  chat, open, docked, busy, greeting, starters, placeholder, footer, actions, dockedClassName, onClose, onSelectConversation,
}: Props) {
  const runtimeRef = useRef<AssistantRuntime | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const loading = chat.conversationsLoading || chat.draftLoading

  function giveBack(text: string | null) {
    const composer = runtimeRef.current?.thread.composer
    if (text && composer && !composer.getState().text) composer.setText(text)
  }

  function startNew() {
    chat.startNew()
    setHistoryOpen(false)
    runtimeRef.current?.thread.composer.setText('')
  }

  function history(): ReactNode {
    if (!historyOpen || loading) return null
    return (
      <div aria-label="Cuộc trò chuyện" className="max-h-36 shrink-0 overflow-y-auto border-y border-card-border p-2">
        {chat.conversationsError ? (
          <Button size="sm" appearance="outline" onClick={() => void chat.reloadConversations()}>Tải lại cuộc trò chuyện</Button>
        ) : chat.conversations.length === 0 ? (
          <p className="m-0 p-2 text-sm text-text-tertiary">Chưa có cuộc trò chuyện.</p>
        ) : chat.conversations.map((conversation) => (
          <Button key={conversation.id} size="sm" appearance="ghost" className="w-full justify-start" aria-pressed={conversation.id === chat.activeId}
            onClick={() => {
              onSelectConversation?.(conversation.id)
              chat.selectConversation(conversation.id)
              setHistoryOpen(false)
            }}>
            <span className="truncate">{conversation.title}</span>
          </Button>
        ))}
      </div>
    )
  }

  const request = chat.confirmRequest
  const handedOver = request?.action === 'compose' || request?.action === 'mock' ? request : null
  const startNow = handedOver && handedOver.total === 0 && !chat.running && !busy ? handedOver : null
  function compose(proposal: NonNullable<typeof handedOver>) {
    chat.dismissConfirm()
    void chat.send(proposal.content, {
      mode: proposal.action === 'mock' ? 'mock-exam' : 'compose',
      compose: { confirmed: true, agreed: true, ...(proposal.action === 'mock' ? { bankSourceId: proposal.sourceId } : {}) },
    })
  }
  const composeNow = useEffectEvent(compose)
  useEffect(() => {
    if (startNow) composeNow(startNow)
  }, [startNow])
  const panel = (
    <ChatPanel messages={chat.messages} mode="compose" pending={chat.running} loading={loading}
      greeting={greeting} starters={starters} placeholder={placeholder} notice={chat.notice} onDismissNotice={() => chat.setNotice(null)}
      settings={chat.settings} onSettingsChange={(patch) => chat.setSettings((previous) => ({ ...previous, ...patch }))}
      papers={chat.papers} papersLoading={chat.papersLoading} papersError={chat.papersError} onReloadPapers={chat.reloadPapers}
      onStartNew={startNew} onStop={chat.cancel} onClose={onClose}
      conversationsOpen={historyOpen} onOpenConversations={() => setHistoryOpen((shown) => !shown)} history={history()}
      onPickPrompt={(_mode, prompt) => runtimeRef.current?.thread.composer.setText(prompt)}
      className={docked ? dockedClassName : 'flex h-full w-full'}
      footer={footer}
    />
  )

  return (
    <AssistantChatProvider run={chat.runStore} runtimeRef={runtimeRef} conversationId={chat.activeId}
      messages={chat.messages} allMessages={chat.allMessages} running={chat.running} loading={loading}
      sendBlocked={loading || chat.conversationsError || busy}
      onSend={(text) => chat.send(text, { mode: 'compose' })} onCancel={chat.cancel} examCard={false}
      onRegenerate={() => {
        const last = chat.messages.at(-1)
        if (last?.role === 'assistant' && last.error && last.retryText) void chat.retry(last.id).then(giveBack)
        else chat.regenerate()
      }}
      onShowBranch={chat.showBranch} onEdit={(text, after) => chat.send(text, { mode: 'compose', after })}>
      <ChatActionsProvider value={{
        ...actions,
        onRetry: (id) => void chat.retry(id).then(giveBack),
        onChooseSubject: (id, subject) => void chat.chooseSubject(id, subject).then(giveBack),
        onAnswerReadingPermission: busy ? undefined : (id, allow) => void chat.answerReadingPermission(id, allow),
      }}>
        {open && handedOver && handedOver.total > 0 && (
          <ConfirmDialog
            title={handedOver.action === 'mock' ? `Soạn đề mô phỏng theo ${handedOver.name}?` : 'Soạn đề mới thay đề hiện tại?'}
            description={`${handedOver.total} câu hiện có sẽ bị thay.`}
            cancelLabel="Giữ đề" confirmLabel="Thay đề" variant="danger" onCancel={chat.dismissConfirm}
            onConfirm={() => compose(handedOver)} />
        )}
        {docked ? (open && panel) : (
          <SheetOverlay isOpen={open} onOpenChange={(shown) => { if (!shown) onClose() }}>
            <SheetContent side="right" showCloseButton={false} className="gap-0 p-0 sm:max-w-md">
              <SheetTitle className="sr-only">Trợ lý AI</SheetTitle>
              {panel}
            </SheetContent>
          </SheetOverlay>
        )}
      </ChatActionsProvider>
    </AssistantChatProvider>
  )
}
