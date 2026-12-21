import { useEffect, useState } from 'react'
import ConsoleButton from '../console/button'
import ConsoleDialog from '../console/dialog'
import ConsoleNotice from '../console/notice'
import StudentButton from '../ui/Button'
import StudentNotice from '../ui/Notice'
import Modal from '../ui/Modal'
import { BarChart3, Check, Plus, RefreshCw } from '../console/icons'
import { chatStatusDot } from '../console/chat-format'
import StudentDiagnosticDialog from '../console/student-diagnostic/StudentDiagnosticDialog'
import { useChatWorkspace } from '../../hooks/useChatWorkspace'
import { useChatThreadController } from '../../hooks/useChatThreadController'
import { useUnsavedActionGuard } from '../../hooks/useUnsavedActionGuard'
import type { ChatStatus } from '../../types/chat'
import ChatInboxList from './chat-inbox-list'
import ChatNewRequestDialog from './chat-new-request-dialog'
import ChatStarNotice from './chat-star-notices'
import ChatThread from './chat-thread'
import ChatThreadDetails from './chat-thread-details'
import type { ChatButton, ChatListRowData, ChatNotice } from './chat-kit'
import { chatStatusLabels } from './chat-status-labels'
import MentorCardDialog from './mentor-card-dialog'
import MentorHoursEditor from './MentorHoursEditor'

export interface ChatWorkspaceProps {
  conversationId?: string
  onSelectConversation: (id?: string) => void
  console?: boolean
}

// The mentor's list has one row of filters: everything, what is unread, or one state. A request waits (OPEN) only
// until someone is put in charge of it, so no waiting request ever reaches a mentor's list.
type ConsoleFilter = 'all' | 'unread' | ChatStatus
const consoleFilters: { id: ConsoleFilter; label: string; dot?: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unread', label: 'Chưa đọc' },
  ...(['IN_PROGRESS', 'RESOLVED'] as const).map((id) => ({
    id,
    label: chatStatusLabels[id],
    dot: chatStatusDot[id],
  })),
]
// A student sees their own waiting requests too, since nobody may be in charge of one yet.
const studentFilters: { id: ConsoleFilter; label: string; dot?: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unread', label: 'Chưa đọc' },
  ...(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((id) => ({
    id,
    label: chatStatusLabels[id],
    dot: chatStatusDot[id],
  })),
]

function mentorOf(conversation: {
  mentor?: { id: string; displayName: string }
  assignedMentor?: { id: string; displayName: string }
}) {
  return conversation.mentor ?? conversation.assignedMentor
}

export default function ChatWorkspace({
  conversationId,
  onSelectConversation,
  console: isConsole = false,
}: ChatWorkspaceProps) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<ChatStatus | ''>('')
  const [unread, setUnread] = useState(false)
  const chat = useChatWorkspace(conversationId, {
    search: query,
    status: status || undefined,
    unread: unread || undefined,
  })
  // A capability-level send block (account restriction) applies on top of the per-conversation flag.
  const canSend = chat.capabilities?.canSend !== false && Boolean(chat.detail?.canSend)
  const { scroll, content, controller: thread } = useChatThreadController(
    conversationId,
    chat,
    canSend
  )
  const [newRequest, setNewRequest] = useState(false)
  // Why a new question is refused shows only once the student asks for one.
  const [blockedShown, setBlockedShown] = useState(false)
  const [hoursOpen, setHoursOpen] = useState(false)
  const [mentorCardId, setMentorCardId] = useState<string | null>(null)
  const [diagnosticStudent, setDiagnosticStudent] = useState<{ id: string; name: string } | null>(
    null
  )
  const [createdId, setCreatedId] = useState<string | null>(null)
  const guard = useUnsavedActionGuard(
    Boolean(thread.draft.trim() || thread.attachments.length || newRequest),
    thread.busy || thread.uploading
  )
  const Button: ChatButton = isConsole ? ConsoleButton : StudentButton
  const Notice: ChatNotice = isConsole ? ConsoleNotice : StudentNotice
  const activeMentor = chat.detail ? mentorOf(chat.detail) : undefined
  const currentUserId = chat.identity.split(':')[0]

  function discardDraft() {
    thread.discardDraft()
    setNewRequest(false)
  }
  function select(id?: string) {
    onSelectConversation(id)
  }

  useEffect(() => {
    // Account and route changes must close what the previous conversation opened.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNewRequest(false)
    setDiagnosticStudent(null)
  }, [conversationId, chat.identity])
  useEffect(() => {
    if (createdId && !newRequest) {
      // Clear the queued selection after the request dialog's navigation guard unmounts.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCreatedId(null)
      onSelectConversation(createdId)
    }
  }, [createdId, newRequest, onSelectConversation])

  const rows: ChatListRowData[] = chat.inbox.map((item) => {
    const mentor = mentorOf(item)
    return {
      id: item.id,
      name: isConsole ? item.student.displayName : item.title,
      avatar: isConsole ? undefined : (mentor?.displayName ?? 'Mentor'),
      updatedAt: item.updatedAt,
      line: isConsole
        ? item.title
        : [mentor?.displayName || 'Đang chờ phân công Mentor', item.subjectName]
            .filter(Boolean)
            .join(' · '),
      status: item.status,
      statusLabel: chatStatusLabels[item.status],
      unread: item.unreadCount,
    }
  })
  const blockedReason =
    chat.detail?.sendDisabledReason ||
    (chat.capabilities?.canSend === false ? chat.capabilities.reason : '') ||
    (chat.detail?.status === 'RESOLVED'
      ? 'Yêu cầu đã hoàn tất. Bạn có thể đọc lịch sử.'
      : 'Bạn hiện không có quyền gửi tin mới. Lịch sử vẫn được giữ.')
  const discardPrompt = (
    <>
      <p className="text-sm text-text-tertiary">
        Nội dung và tệp chưa gửi sẽ bị bỏ khi rời hội thoại.
      </p>
      <div className="mt-5 flex justify-end gap-3">
        <Button appearance="outline" onClick={guard.cancelDiscard}>
          Tiếp tục viết
        </Button>
        <Button
          onClick={() => {
            discardDraft()
            guard.confirmDiscard()
          }}
        >
          Bỏ bản nháp
        </Button>
      </div>
    </>
  )
  return (
    <div
      className={
        isConsole
          ? 'space-y-4'
          : // The student shell gives the page no height of its own, so the workspace takes what is left of the
            // window: the list then scrolls inside the pane and the page never grows past the window.
            'flex min-h-0 flex-col gap-4 md:h-[calc(100dvh-var(--chat-page-top,210px))]'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          className={
            isConsole
              ? 'text-2xl font-semibold text-text-primary'
              : 'text-2xl font-bold tracking-[-0.4px] text-text-heading'
          }
        >
          {isConsole ? 'Hỗ trợ học viên' : 'Hỏi Mentor'}
        </h1>
        <div className="flex gap-2">
          {isConsole && (
            <Button appearance="outline" onClick={() => setHoursOpen(true)}>
              Giờ hỗ trợ
            </Button>
          )}
          {!isConsole && (
            <Button
              disabled={!chat.capabilities}
              onClick={() => {
                if (!chat.capabilities?.canCreate) {
                  setBlockedShown(true)
                  return
                }
                guard.requestAction(() => {
                  discardDraft()
                  setNewRequest(true)
                })
              }}
            >
              <Plus size={16} />
              Yêu cầu mới
            </Button>
          )}
          <Button
            appearance="outline"
            size={isConsole ? undefined : 'icon'}
            aria-label="Tải lại chat"
            onClick={() => {
              void chat.refreshInbox()
              void chat.refreshDetail()
            }}
          >
            <RefreshCw size={16} />
          </Button>
        </div>
      </div>
      {chat.error && <Notice tone="danger">{chat.error}</Notice>}
      {blockedShown && chat.capabilities && !chat.capabilities.canCreate && !isConsole && (
        <ChatStarNotice variant="blocked" reason={chat.capabilities.reason} />
      )}
      {chat.socketState !== 'connected' && (
        <Notice tone="info">
          {chat.socketState === 'connecting'
            ? 'Đang kết nối chat…'
            : 'Chat đang ngoại tuyến. Tin nhắn đã lưu vẫn tải được. Nhấn tải lại để cập nhật.'}
        </Notice>
      )}
      <div
        className={`grid min-h-[560px] overflow-hidden border border-card-border bg-card-background text-text-primary ${
          isConsole
            ? 'rounded-xl md:h-[min(720px,calc(100dvh-210px))] md:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]'
            : 'min-h-0 flex-1 rounded-2xl shadow-card md:grid-cols-[300px_minmax(0,1fr)]'
        }`}
      >
        <ChatInboxList
          title="Hội thoại"
          wrapTabs={!isConsole}
          tabs={isConsole ? consoleFilters : studentFilters}
          tab={unread ? 'unread' : status || 'all'}
          onTab={(next) => {
            setUnread(next === 'unread')
            setStatus(next === 'all' || next === 'unread' ? '' : (next as ChatStatus))
          }}
          query={query}
          onQuery={setQuery}
          rows={rows}
          loading={chat.loading}
          emptyLabel="Chưa có hội thoại phù hợp."
          hasMore={Boolean(chat.cursor)}
          onLoadMore={() => void chat.refreshInbox(chat.cursor ?? undefined)}
          onSelect={select}
          conversationId={conversationId}
          Button={Button}
        />
        <ChatThread
          active={Boolean(conversationId)}
          detail={chat.detail}
          detailLoading={chat.detailLoading}
          detailError={chat.detailError}
          messages={chat.messages}
          currentUserId={currentUserId}
          scroll={scroll}
          content={content}
          thread={thread}
          headerName={
            isConsole ? chat.detail?.student.displayName : activeMentor?.displayName
          }
          headerMeta={
            isConsole
              ? [chat.detail?.student.displayName, chat.detail?.subjectName]
              : [
                  activeMentor?.displayName || 'Đang chờ phân công Mentor',
                  chat.detail?.subjectName,
                ]
          }
          headerDetails={
            !isConsole && chat.detail ? (
              <ChatThreadDetails detail={chat.detail} onOpenMentorCard={setMentorCardId} />
            ) : undefined
          }
          onBack={() => select()}
          canSend={canSend}
          blockedReason={blockedReason}
          attachmentsEnabled={Boolean(chat.capabilities?.attachmentsEnabled)}
          attachmentsUnavailableLabel={isConsole ? undefined : 'Tệp đính kèm chưa khả dụng'}
          onTyping={chat.sendTyping}
          Button={Button}
          Notice={Notice}
          actions={
            <>
              {isConsole && chat.detail?.student?.id && (
                <Button
                  appearance="outline"
                  size="sm"
                  onClick={() =>
                    setDiagnosticStudent({
                      id: chat.detail!.student.id,
                      name: chat.detail!.student.displayName,
                    })
                  }
                >
                  <BarChart3 size={14} />
                  Năng lực học viên
                </Button>
              )}
              {canSend && chat.detail && chat.detail.status !== 'RESOLVED' && (
                <Button
                  appearance="outline"
                  size="sm"
                  disabled={
                    thread.busy || Boolean(thread.draft.trim()) || thread.attachments.length > 0
                  }
                  onClick={() => void thread.resolve()}
                >
                  <Check size={14} />
                  Hoàn tất
                </Button>
              )}
            </>
          }
        />
      </div>
      {newRequest && (
        <ChatNewRequestDialog
          price={chat.capabilities?.questionPrice}
          balance={chat.capabilities?.balance}
          attachmentsEnabled={Boolean(chat.capabilities?.attachmentsEnabled)}
          maxFileBytes={chat.capabilities?.maxFileBytes}
          maxAttachments={chat.capabilities?.maxAttachments}
          onCancel={() => guard.requestAction(() => setNewRequest(false))}
          onCreated={(id) => {
            setNewRequest(false)
            void chat.refreshInbox()
            setCreatedId(id)
          }}
        />
      )}
      {hoursOpen && <MentorHoursEditor isConsole={isConsole} onClose={() => setHoursOpen(false)} />}
      {mentorCardId && (
        <MentorCardDialog mentorId={mentorCardId} onClose={() => setMentorCardId(null)} />
      )}
      {isConsole && (
        <StudentDiagnosticDialog
          open={Boolean(diagnosticStudent)}
          studentId={diagnosticStudent?.id ?? null}
          studentName={diagnosticStudent?.name}
          onClose={() => setDiagnosticStudent(null)}
        />
      )}
      {guard.hasPendingAction &&
        (isConsole ? (
          <ConsoleDialog open title="Bỏ bản nháp chưa gửi?" onClose={guard.cancelDiscard}>
            {discardPrompt}
          </ConsoleDialog>
        ) : (
          <Modal open title="Bỏ bản nháp chưa gửi?" onClose={guard.cancelDiscard}>
            {discardPrompt}
          </Modal>
        ))}
    </div>
  )
}
