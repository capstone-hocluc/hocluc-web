import SelectField from '../console/select-field'
import { useEffect, useRef, useState, useCallback, type ComponentProps } from 'react'
import ConsoleButton from '../console/button'
import ConsoleNotice from '../console/notice'
import StudentButton from '../ui/Button'
import StudentNotice from '../ui/Notice'
import ConsoleDialog from '../console/dialog'
import { fieldControlClass } from '../console/form-field'
import FormulaTextarea from '../ui/math/FormulaTextarea'
import MathText from '../ui/MathText'
import FormulaPreview from './FormulaPreview'
import { ChatMessageBubble } from '../console/chat-presentation'
import { chatDay, chatStatusDot } from '../console/chat-format'
import ChatComposerBox from '../console/chat/chat-composer-box'
import ChatFilterTabs from '../console/chat/chat-filter-tabs'
import ChatListRow from '../console/chat/chat-list-row'
import ChatListSkeleton from '../console/chat/chat-list-skeleton'
import ChatThreadHeader from '../console/chat/chat-thread-header'
import { SearchInput } from '../console/filter-toolbar'
import Modal from '../ui/Modal'
import { ArrowLeft, BarChart3, Send, Search, RefreshCw, FileText, Check, Plus } from '../console/icons'
import { chatService } from '../../services/chatService'
import { ApiError } from '../../lib/api'
import {
  chatError,
  chatIdentity,
  mergeMessages,
  useChatWorkspace,
} from '../../hooks/useChatWorkspace'
import { useUnsavedActionGuard } from '../../hooks/useUnsavedActionGuard'
import type {
  ChatAttachment,
  ChatConversation,
  ChatStatus,
  ChatSubjectOption,
  CreateChatConversation,
  SendChatMessage,
} from '../../types/chat'
import { CreditAmount } from '../credits/CreditIcon'
import { refreshCredits } from '../../lib/credits'
import MentorHoursEditor from './MentorHoursEditor'
import MentorCardDialog from './mentor-card-dialog'
import SubjectChipGroup from './SubjectChipGroup'
import StudentDiagnosticDialog from '../console/student-diagnostic/StudentDiagnosticDialog'
export interface ChatWorkspaceProps {
  conversationId?: string
  onSelectConversation: (id?: string) => void
  console?: boolean
}
// What happened to the stars a question cost, as the student sees it.
const creditStatusLabels: Record<'HELD' | 'CAPTURED' | 'RELEASED', string> = {
  HELD: 'đang tạm giữ, chỉ trừ khi mentor trả lời',
  CAPTURED: 'đã trừ',
  RELEASED: 'đã hoàn lại',
}
const statusLabels: Record<ChatStatus, string> = {
  OPEN: 'Chờ hỗ trợ',
  IN_PROGRESS: 'Đang hỗ trợ',
  RESOLVED: 'Đã hoàn tất',
}
const studentStatusChip: Record<ChatStatus, string> = {
  OPEN: 'bg-badge-warning-bg text-badge-warning-text',
  IN_PROGRESS: 'bg-primary-soft text-primary-text',
  RESOLVED: 'bg-badge-success-bg text-badge-success-text',
}
// The mentor's list has one row of filters: everything, what is unread, or one state. A request waits (OPEN) only
// until someone is put in charge of it, so no waiting request ever reaches a mentor's list.
type ConsoleFilter = 'all' | 'unread' | ChatStatus
const consoleFilters: { id: ConsoleFilter; label: string; dot?: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unread', label: 'Chưa đọc' },
  ...(['IN_PROGRESS', 'RESOLVED'] as const).map((id) => ({
    id,
    label: statusLabels[id],
    dot: chatStatusDot[id],
  })),
]
const MAX_BODY_LENGTH = 4000

function mentorOf(conversation: Pick<ChatConversation, 'mentor' | 'assignedMentor'>) {
  return conversation.mentor ?? conversation.assignedMentor
}

function isSubjectOption(item: unknown): item is ChatSubjectOption {
  return (
    Boolean(item) &&
    typeof item === 'object' &&
    typeof (item as ChatSubjectOption).id === 'string' &&
    (item as ChatSubjectOption).id.length > 0 &&
    typeof (item as ChatSubjectOption).name === 'string' &&
    (item as ChatSubjectOption).name.length > 0
  )
}

function extractSubjects(data: unknown): ChatSubjectOption[] {
  if (!data || typeof data !== 'object') return []
  const raw = (data as { subjects?: unknown }).subjects
  if (!Array.isArray(raw)) return []
  return raw.filter(isSubjectOption)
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
  const [draft, setDraft] = useState('')
  const [attachments, setAttachments] = useState<ChatAttachment[]>([])
  const [pendingSend, setPendingSend] = useState<SendChatMessage | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [composerError, setComposerError] = useState('')
  const [newRequest, setNewRequest] = useState(false)
  const [hoursOpen, setHoursOpen] = useState(false)
  const [mentorCardId, setMentorCardId] = useState<string | null>(null)
  const [diagnosticStudent, setDiagnosticStudent] = useState<{ id: string; name: string } | null>(null)
  const [newMessages, setNewMessages] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const previousMessageCount = useRef(0)
  const nearBottom = useRef(true)
  const scrollToEnd = useRef(false)
  const prepending = useRef(false)
  const pendingPrepend = useRef<{ top: number; height: number } | null>(null)
  const readSequence = useRef(0)
  const [createdId, setCreatedId] = useState<string | null>(null)
  const activeSelection = useRef(conversationId)
  useEffect(() => {
    activeSelection.current = conversationId
  }, [conversationId])
  const guard = useUnsavedActionGuard(
    Boolean(draft.trim() || attachments.length || newRequest),
    busy || uploading
  )
  // A capability-level send block (account restriction) applies on top of the per-conversation flag.
  const canSend = chat.capabilities?.canSend !== false && Boolean(chat.detail?.canSend)
  const activeMentor = chat.detail ? mentorOf(chat.detail) : undefined
  const Button = isConsole ? ConsoleButton : StudentButton
  const Notice = isConsole ? ConsoleNotice : StudentNotice
  const surface = isConsole
    ? 'border-card-border bg-card-background text-text-primary'
    : 'border-line-card bg-surface text-text-heading'
  const muted = isConsole ? 'text-text-tertiary' : 'text-text-body'
  const line = isConsole ? 'border-card-border' : 'border-line'
  const secondary = isConsole ? 'bg-background-gray-secondary' : 'bg-surface-brand'
  const control = isConsole
    ? 'border-card-border bg-input-background text-text-primary placeholder:text-input-placeholder-text focus:ring-input-primary-focus-border'
    : 'border-line bg-surface text-text-heading placeholder:text-text-faint focus:border-primary focus:ring-primary/20'
  const field = isConsole
    ? fieldControlClass
    : `w-full rounded-xl border px-3.5 py-2.5 text-[15px] font-semibold outline-none focus:ring-4 disabled:opacity-50 ${control}`
  const currentUserId = chat.identity.split(':')[0]
  function discardDraft() {
    setDraft('')
    setAttachments([])
    setPendingSend(null)
    setComposerError('')
    setNewRequest(false)
  }
  function select(id?: string) {
    onSelectConversation(id)
  }
  useEffect(() => {
    // Account and route changes must purge editor data before new conversation use.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft('')
    setAttachments([])
    setPendingSend(null)
    setComposerError('')
    setBusy(false)
    setUploading(false)
    setNewRequest(false)
    setDiagnosticStudent(null)
    nearBottom.current = true
    previousMessageCount.current = 0
    setNewMessages(false)
    readSequence.current = 0
  }, [conversationId, chat.identity])
  useEffect(() => {
    // A missing detail means access was revoked or the request is gone: drop the
    // composer so a purged transcript can never be replayed into a new send.
    if (chat.detail || chat.detailLoading) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft('')
    setAttachments([])
    setPendingSend(null)
  }, [chat.detail, chat.detailLoading])
  useEffect(() => {
    if (createdId && !newRequest) {
      // Clear the queued selection after the request dialog's navigation guard unmounts.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCreatedId(null)
      onSelectConversation(createdId)
    }
  }, [createdId, newRequest, onSelectConversation])
  const { messages: visibleMessages, readableSequence, refreshInbox } = chat
  const markVisibleRead = useCallback(() => {
    // A confirmed POST can render above unseen messages. Never acknowledge
    // past the contiguous REST batch that has actually committed to the UI.
    const latest = Math.min(visibleMessages.at(-1)?.sequence ?? 0, readableSequence)
    if (
      !conversationId ||
      !nearBottom.current ||
      document.visibilityState !== 'visible' ||
      !document.hasFocus() ||
      latest <= readSequence.current
    )
      return
    const id = conversationId,
      scope = chatIdentity()
    readSequence.current = latest
    void chatService
      .markRead(id, latest)
      .then(() => {
        if (scope === chatIdentity() && activeSelection.current === id)
          void refreshInbox(undefined, true)
      })
      .catch(() => {
        if (scope === chatIdentity() && activeSelection.current === id) readSequence.current = 0
      })
  }, [visibleMessages, readableSequence, refreshInbox, conversationId])
  useEffect(() => {
    const count = chat.messages.length
    const container = scroll.current
    const prepend = pendingPrepend.current
    if (container && prepend) {
      // Restore the reading position after older messages were prepended; this
      // runs after React committed the new articles, so scrollHeight is final.
      container.scrollTop = prepend.top + (container.scrollHeight - prepend.height)
      pendingPrepend.current = null
      prepending.current = false
    } else if (container && count > previousMessageCount.current && !prepending.current) {
      if (nearBottom.current || scrollToEnd.current || previousMessageCount.current === 0) {
        container.scrollTop = container.scrollHeight
        setNewMessages(false)
      } else setNewMessages(true)
    }
    scrollToEnd.current = false
    previousMessageCount.current = count
    if (!prepending.current && !pendingPrepend.current) markVisibleRead()
  }, [chat.messages, markVisibleRead])
  useEffect(() => {
    window.addEventListener('focus', markVisibleRead)
    document.addEventListener('visibilitychange', markVisibleRead)
    return () => {
      window.removeEventListener('focus', markVisibleRead)
      document.removeEventListener('visibilitychange', markVisibleRead)
    }
  }, [markVisibleRead])
  async function send() {
    if (!conversationId || !canSend || busy || uploading || (!draft.trim() && !attachments.length))
      return
    const id = conversationId,
      scope = chatIdentity()
    const payload = pendingSend ?? {
      body: draft.trim(),
      clientMessageId: crypto.randomUUID(),
      attachmentIds: attachments.map((file) => file.id),
    }
    // Freeze the payload on failure so retry always reuses the same key and content.
    setPendingSend(payload)
    setBusy(true)
    setComposerError('')
    try {
      const response = await chatService.sendMessage(id, payload)
      // A response that lands after access was revoked must not repaint the purge.
      if (scope !== chatIdentity() || activeSelection.current !== id || chat.isAccessRevoked())
        return
      if (!response.data) throw new Error('Máy chủ chưa xác nhận tin nhắn.')
      scrollToEnd.current = true
      chat.setMessages((previous) => mergeMessages(previous, [response.data!]))
      setDraft('')
      setAttachments([])
      setPendingSend(null)
      void chat.refreshDetail()
      void chat.refreshInbox()
    } catch (cause) {
      if (scope === chatIdentity() && activeSelection.current === id && !chat.isAccessRevoked()) {
        setComposerError(chatError(cause))
        void chat.refreshDetail()
      }
    } finally {
      if (scope === chatIdentity() && activeSelection.current === id) setBusy(false)
    }
  }
  async function attach(files: FileList | null) {
    if (!files?.length || !conversationId || !canSend || uploading || busy || pendingSend) return
    const id = conversationId,
      scope = chatIdentity()
    const chosen = [...files]
    const max = chat.capabilities?.maxAttachments ?? 3
    if (chosen.length + attachments.length > max) {
      setComposerError(`Mỗi tin nhắn tối đa ${max} tệp.`)
      return
    }
    const maxBytes = chat.capabilities?.maxFileBytes ?? 10 * 1024 * 1024
    if (
      chosen.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type) ||
          file.size > maxBytes
      )
    ) {
      setComposerError('Chỉ nhận ảnh JPEG, PNG, WebP hoặc PDF trong giới hạn dung lượng.')
      return
    }
    setUploading(true)
    setComposerError('')
    try {
      for (const file of chosen) {
        const reservation = await chatService.reserveAttachment(id, {
          name: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        })
        if (scope !== chatIdentity() || activeSelection.current !== id) return
        if (!reservation.data) throw new Error('Không nhận được đường dẫn tải tệp.')
        await chatService.uploadAttachment(reservation.data, file)
        if (scope !== chatIdentity() || activeSelection.current !== id) return
        const complete = await chatService.completeAttachment(id, reservation.data.attachmentId)
        if (scope !== chatIdentity() || activeSelection.current !== id) return
        if (!complete.data) throw new Error('Tệp chưa được xác minh.')
        setAttachments((previous) => [...previous, complete.data!])
      }
    } catch (cause) {
      if (scope === chatIdentity() && activeSelection.current === id)
        setComposerError(chatError(cause))
    } finally {
      if (scope === chatIdentity() && activeSelection.current === id) setUploading(false)
    }
  }
  async function download(attachmentId: string, fileName: string) {
    if (!conversationId) return
    const scope = chatIdentity(),
      id = conversationId
    const preview = window.open('about:blank', '_blank')
    if (preview) preview.opener = null
    try {
      const content = await chatService.downloadAttachmentContent(id, attachmentId)
      if (scope !== chatIdentity() || activeSelection.current !== id) {
        preview?.close()
        return
      }
      const objectUrl = URL.createObjectURL(content)
      if (preview && !preview.closed) preview.location.replace(objectUrl)
      else {
        const link = document.createElement('a')
        link.href = objectUrl
        link.download = fileName
        link.click()
      }
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
    } catch (cause) {
      preview?.close()
      if (scope === chatIdentity() && activeSelection.current === id)
        setComposerError(chatError(cause))
    }
  }
  async function resolve() {
    if (!conversationId || busy || !canSend) return
    const scope = chatIdentity(),
      id = conversationId
    setBusy(true)
    try {
      await chatService.resolve(id)
      if (scope === chatIdentity() && activeSelection.current === id) {
        await chat.refreshDetail()
        void chat.refreshInbox()
      }
    } catch (cause) {
      if (scope === chatIdentity() && activeSelection.current === id)
        setComposerError(chatError(cause))
    } finally {
      if (scope === chatIdentity() && activeSelection.current === id) setBusy(false)
    }
  }
  function actionButton(props: ComponentProps<typeof StudentButton>) {
    return <Button {...props} />
  }
  const startsDay = (index: number) =>
    index === 0 || chatDay(chat.messages[index].createdAt) !== chatDay(chat.messages[index - 1].createdAt)
  const sendLocked = !canSend || busy || Boolean(pendingSend)
  const messageField = (
    <FormulaTextarea
      ariaLabel="Tin nhắn"
      rows={3}
      unstyled
      className={
        isConsole
          ? 'block min-h-20 w-full resize-none bg-transparent px-4 py-3 text-base text-text-primary outline-none placeholder:text-input-placeholder-text disabled:cursor-not-allowed'
          : field
      }
      placeholder="Viết tin nhắn…"
      value={draft}
      disabled={sendLocked}
      onValueChange={(value) => {
        setDraft(value)
        chat.sendTyping()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault()
          void send()
        }
      }}
    />
  )
  const attachInput = (
    <input
      aria-label="Đính kèm ảnh hoặc PDF"
      className="sr-only"
      type="file"
      multiple
      accept="image/jpeg,image/png,image/webp,application/pdf"
      disabled={sendLocked || uploading}
      onChange={(event) => {
        void attach(event.target.files)
        event.target.value = ''
      }}
    />
  )
  const sendButton = (
    <Button type="submit" disabled={!canSend || busy || uploading || (!draft.trim() && !attachments.length)}>
      <Send size={16} />
      {busy ? 'Đang gửi…' : pendingSend ? 'Thử gửi lại' : 'Gửi'}
    </Button>
  )
  return (
    <div className="space-y-4">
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
              disabled={!chat.capabilities?.canCreate}
              onClick={() =>
                guard.requestAction(() => {
                  discardDraft()
                  setNewRequest(true)
                })
              }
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
      {chat.capabilities && !chat.capabilities.canCreate && !isConsole && (
        <Notice tone="warning">
          {chat.capabilities.reason ||
            'Bạn cần khóa đã mua còn hiệu lực để gửi yêu cầu. Lịch sử vẫn có thể xem.'}
        </Notice>
      )}
      {chat.socketState !== 'connected' && (
        <Notice tone="info">
          {chat.socketState === 'connecting'
            ? 'Đang kết nối chat…'
            : 'Chat đang ngoại tuyến. Tin nhắn đã lưu vẫn tải được; nhấn tải lại để cập nhật.'}
        </Notice>
      )}
      <div
        className={`grid min-h-[560px] overflow-hidden ${isConsole ? 'rounded-xl border' : 'rounded-2xl border shadow-card'} md:h-[min(720px,calc(100dvh-210px))] ${isConsole ? 'md:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]' : 'md:grid-cols-[300px_minmax(0,1fr)]'} ${surface}`}
      >
        <aside
          aria-label="Danh sách hội thoại"
          className={`flex min-h-0 flex-col border-r ${line} ${conversationId ? 'hidden md:flex' : 'flex'}`}
        >
          {isConsole ? (
            <div className="space-y-3 p-4">
              <h2 className="text-lg font-semibold text-text-primary">Hội thoại</h2>
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Tìm hội thoại"
                className="h-11 sm:max-w-none"
              />
              <ChatFilterTabs
                label="Lọc hội thoại"
                tabs={consoleFilters}
                value={unread ? 'unread' : status || 'all'}
                onChange={(next) => {
                  setUnread(next === 'unread')
                  setStatus(next === 'all' || next === 'unread' ? '' : next)
                }}
              />
            </div>
          ) : (
            <div className={`space-y-3 border-b p-4 ${line}`}>
              <label className="relative block">
                <Search size={16} className={`absolute top-3.5 left-3 ${muted}`} />
                <input
                  aria-label="Tìm hội thoại"
                  className={`${field} pl-9`}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Tìm hội thoại"
                />
              </label>
              <SelectField
                ariaLabel="Trạng thái hội thoại"
                triggerClassName={field}
                value={status}
                onChange={(nextValue) => setStatus(nextValue as ChatStatus | '')}
                options={[
                  { id: '', label: 'Tất cả trạng thái' },
                  ...Object.entries(statusLabels).map(([key, label]) => ({
                    id: String(key),
                    label,
                  })),
                ]}
              />
              <label className="flex min-h-11 items-center gap-2 text-[15px] font-bold text-text-heading">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={unread}
                  onChange={(event) => setUnread(event.target.checked)}
                />
                Chưa đọc
              </label>
            </div>
          )}
          <div className={`min-h-0 flex-1 app-scroll overflow-y-auto ${isConsole ? 'px-2 pb-2' : ''}`}>
            {chat.loading && !chat.inbox.length &&
              (isConsole ? (
                <ChatListSkeleton label="Đang tải hội thoại" />
              ) : (
                <p role="status" className={`p-5 text-sm ${muted}`}>
                  Đang tải hội thoại…
                </p>
              ))}
            {!chat.loading && !chat.inbox.length && !chat.error && (
              <p className={`p-5 text-sm ${muted}`}>Chưa có hội thoại phù hợp.</p>
            )}
            {chat.inbox.map((item) =>
              isConsole ? (
                <ChatListRow
                  key={item.id}
                  name={item.student.displayName}
                  updatedAt={item.updatedAt}
                  line={item.title}
                  status={item.status}
                  statusLabel={statusLabels[item.status]}
                  active={item.id === conversationId}
                  onSelect={() => select(item.id)}
                  trailing={
                    item.unreadCount > 0 && (
                      <span
                        aria-label={`${item.unreadCount} tin chưa đọc`}
                        className="min-w-5 shrink-0 rounded-full bg-button-primary-background px-1.5 py-0.5 text-center text-xs font-medium text-button-primary-text tabular-nums"
                      >
                        {item.unreadCount}
                      </span>
                    )
                  }
                />
              ) : (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => select(item.id)}
                  aria-current={item.id === conversationId ? 'true' : undefined}
                  className={`block w-full border-b p-4 text-left transition-colors hover:bg-surface-brand focus-visible:-outline-offset-3 focus-visible:outline-3 focus-visible:outline-focus-ring ${line} ${item.id === conversationId ? `${secondary} ` : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold break-words text-text-heading">
                      {item.title}
                    </span>
                    {item.unreadCount > 0 && (
                      <span
                        aria-label={`${item.unreadCount} tin chưa đọc`}
                        className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-white"
                      >
                        {item.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className={`mt-1 text-xs ${muted}`}>
                    {mentorOf(item)?.displayName || 'Đang chờ Mentor'}{' '}
                    · {item.subjectName || 'Môn học'}
                  </p>
                  <p className={`mt-2 line-clamp-2 text-sm ${muted}`}>
                    {item.lastMessagePreview || statusLabels[item.status]}
                  </p>
                  <span
                    className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${studentStatusChip[item.status]}`}
                  >
                    {statusLabels[item.status]}
                  </span>
                </button>
              )
            )}
            {chat.cursor && (
              <div className="p-4">
                <Button
                  appearance="outline"
                  disabled={chat.loading}
                  onClick={() => void chat.refreshInbox(chat.cursor!)}
                >
                  Tải thêm hội thoại
                </Button>
              </div>
            )}
          </div>
        </aside>
        <section
          aria-label="Hội thoại"
          className={`flex min-h-0 min-w-0 flex-col ${conversationId ? 'flex' : 'hidden md:flex'}`}
        >
          {!conversationId ? (
            <div className={`flex flex-1 items-center justify-center p-8 text-center ${muted}`}>
              Chọn một hội thoại để xem tin nhắn.
            </div>
          ) : (
            <>
              {isConsole ? (
                <ChatThreadHeader
                  name={chat.detail?.student.displayName}
                  title={chat.detail?.title || 'Hội thoại'}
                  status={chat.detail?.status}
                  statusLabel={chat.detail && statusLabels[chat.detail.status]}
                  meta={[chat.detail?.student.displayName, chat.detail?.subjectName]}
                  backLabel="Quay lại danh sách hội thoại"
                  onBack={() => select()}
                >
                  {chat.detail?.student?.id && (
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
                      disabled={busy || Boolean(draft.trim()) || attachments.length > 0}
                      onClick={() => void resolve()}
                    >
                      <Check size={14} />
                      Hoàn tất
                    </Button>
                  )}
                </ChatThreadHeader>
              ) : (
                <div className={`flex items-start justify-between gap-3 border-b bg-surface-brand p-4 ${line}`}>
                  <div className="flex min-w-0 items-start gap-2">
                    <Button
                      appearance="ghost"
                      size="icon"
                      aria-label="Quay lại danh sách hội thoại"
                      className="md:hidden"
                      onClick={() => select()}
                    >
                      <ArrowLeft size={18} />
                    </Button>
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold tracking-[-0.3px] break-words text-text-heading">
                        {chat.detail?.title || 'Hội thoại'}
                      </h2>
                      {chat.detail && (
                        <>
                          <p className={`mt-1 text-xs ${muted}`}>
                            {[
                              activeMentor?.displayName || 'Đang chờ phân công Mentor',
                              chat.detail.subjectName,
                              statusLabels[chat.detail.status],
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                          <p className={`mt-1 text-xs ${muted}`}>
                            {chat.detail.mentorAvailability?.label || 'Chưa thiết lập lịch hỗ trợ'}
                            {activeMentor && (
                              <>
                                {' · '}
                                <button
                                  type="button"
                                  className="font-semibold text-primary-text underline-offset-2 hover:underline"
                                  onClick={() => setMentorCardId(activeMentor.id)}
                                >
                                  Xem hồ sơ Mentor
                                </button>
                              </>
                            )}
                          </p>
                          {chat.detail.creditCost ? (
                            <p className={`mt-1 inline-flex items-center gap-1 text-xs ${muted}`}>
                              <CreditAmount value={chat.detail.creditCost} size={14} />
                              {creditStatusLabels[chat.detail.creditStatus ?? 'HELD']}
                            </p>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {canSend && chat.detail && chat.detail.status !== 'RESOLVED' && (
                    <Button
                      appearance="outline"
                      size="sm"
                      disabled={busy || Boolean(draft.trim()) || attachments.length > 0}
                      onClick={() => void resolve()}
                    >
                      <Check size={14} />
                      Hoàn tất
                    </Button>
                  )}
                  </div>
                </div>
              )}
              {chat.detailError && (
                <div className="p-4">
                  <Notice tone="danger">{chat.detailError}</Notice>
                </div>
              )}
              {chat.detail?.contextSnapshot && (
                <details className={`border-b p-4 text-sm ${line}`}>
                  <summary
                    className={
                      isConsole
                        ? 'cursor-pointer font-medium'
                        : 'cursor-pointer font-semibold text-text-heading'
                    }
                  >
                    Ngữ cảnh bài toán
                  </summary>
                  <p className={`mt-2 text-xs ${muted}`}>
                    Nguồn: {chat.detail.contextSnapshot.source} · Nội dung do người gửi cung cấp
                  </p>
                  {[
                    chat.detail.contextSnapshot.problem,
                    chat.detail.contextSnapshot.solution,
                    chat.detail.contextSnapshot.conversationExcerpt,
                  ]
                    .filter(Boolean)
                    .map((text, index) => (
                      <p key={index} className="mt-3 whitespace-pre-wrap break-words">
                        {text}
                      </p>
                    ))}
                </details>
              )}
              <div
                ref={scroll}
                onScroll={() => {
                  const el = scroll.current
                  if (el) {
                    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90
                    if (nearBottom.current) {
                      setNewMessages(false)
                      markVisibleRead()
                    }
                  }
                }}
                className={`min-h-[240px] flex-1 space-y-4 app-scroll overflow-y-auto p-4 md:min-h-0 ${isConsole ? '' : 'bg-surface-soft'}`}
                aria-live="polite"
                aria-busy={chat.detailLoading}
              >
                {chat.detailLoading && <p className={`text-sm ${muted}`}>Đang tải tin nhắn…</p>}
                {chat.hasOlder && (
                  <Button
                    appearance="outline"
                    size="sm"
                    onClick={async () => {
                      const el = scroll.current
                      if (!el || pendingPrepend.current) return
                      pendingPrepend.current = { top: el.scrollTop, height: el.scrollHeight }
                      prepending.current = true
                      const loaded = await chat.loadOlder()
                      if (!loaded) {
                        pendingPrepend.current = null
                        prepending.current = false
                      }
                    }}
                  >
                    Tải tin nhắn cũ
                  </Button>
                )}
                {chat.messages.map((message, index) =>
                  isConsole ? (
                    <ChatMessageBubble
                      key={message.id}
                      message={message}
                      outgoing={message.senderId === currentUserId}
                      showDay={startsDay(index)}
                      showSender={
                        message.senderId !== currentUserId &&
                        (startsDay(index) || chat.messages[index - 1].senderId !== message.senderId)
                      }
                      onDownload={(id, name) => {
                        void download(id, name)
                      }}
                    />
                  ) : (
                    <article
                      key={message.id}
                      className={`max-w-[85%] rounded-xl border px-4 py-3 ${message.senderId === currentUserId ? 'ml-auto rounded-br-md border-primary bg-primary text-white shadow-none' : 'rounded-bl-md border-line-card bg-surface text-text-heading shadow-card-soft'}`}
                    >
                      <p className="text-[13px] font-semibold">{message.senderName}</p>
                      <div className="mt-1.5 whitespace-pre-wrap break-words text-[15px] [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden">
                        <MathText>{message.body}</MathText>
                      </div>
                      {message.attachments.map((file) => (
                        <button
                          type="button"
                          key={file.id}
                          className="mt-2 flex max-w-full items-center gap-2 text-left text-sm underline"
                          onClick={() => void download(file.id, file.name)}
                        >
                          <FileText size={16} className="shrink-0" />
                          <span className="break-all">{file.name}</span>
                        </button>
                      ))}
                      <p
                        className={`mt-2 text-xs ${message.senderId === currentUserId ? 'text-white/85' : muted}`}
                      >
                        {new Date(message.createdAt).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </p>
                    </article>
                  )
                )}
                {!chat.detailLoading && chat.detail && !chat.messages.length && (
                  <p className={`text-sm ${muted}`}>Chưa có tin nhắn.</p>
                )}
              </div>
              {newMessages && (
                <div className="px-4 pb-2">
                  <Button
                    size="sm"
                    appearance="outline"
                    onClick={() => {
                      if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
                      nearBottom.current = true
                      setNewMessages(false)
                      markVisibleRead()
                    }}
                  >
                    Tin nhắn mới ↓
                  </Button>
                </div>
              )}
              {chat.detail && (
                <form
                  className={isConsole ? 'space-y-3 px-4 pb-4' : `space-y-3 border-t p-4 ${line}`}
                  onSubmit={(event) => {
                    event.preventDefault()
                    void send()
                  }}
                >
                  {!canSend && (
                    <Notice tone="warning">
                      {chat.detail.sendDisabledReason ||
                        (chat.capabilities?.canSend === false ? chat.capabilities.reason : '') ||
                        (chat.detail.status === 'RESOLVED'
                          ? 'Yêu cầu đã hoàn tất. Bạn có thể đọc lịch sử.'
                          : 'Bạn hiện không có quyền gửi tin mới. Lịch sử vẫn được giữ.')}{' '}
                    </Notice>
                  )}
                  {composerError && <Notice tone="danger">{composerError}</Notice>}
                  {attachments.length > 0 && (
                    <ul className="space-y-1 text-sm">
                      {attachments.map((file) => (
                        <li key={file.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">{file.name}</span>
                          <button
                            type="button"
                            className={
                              isConsole
                                ? undefined
                                : 'cursor-pointer font-semibold text-primary-text underline'
                            }
                            disabled={busy || Boolean(pendingSend)}
                            onClick={() =>
                              setAttachments((previous) =>
                                previous.filter((item) => item.id !== file.id)
                              )
                            }
                          >
                            Bỏ tệp
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <FormulaPreview text={draft} className={line} />
                  {isConsole ? (
                    <ChatComposerBox
                      hint="Enter để gửi · Shift+Enter để xuống dòng"
                      field={messageField}
                      action={sendButton}
                      tools={
                        chat.capabilities?.attachmentsEnabled && (
                          <label
                            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-text-secondary focus-within:ring-2 focus-within:ring-input-primary-focus-border ${sendLocked || uploading ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-card-background hover:text-text-primary'}`}
                          >
                            <FileText size={16} aria-hidden="true" />
                            {uploading ? 'Đang tải tệp…' : 'Đính kèm ảnh / PDF'}
                            {attachInput}
                          </label>
                        )
                      }
                    />
                  ) : (
                    <>
                      {messageField}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className={`text-xs ${muted}`}>
                          {chat.capabilities?.attachmentsEnabled ? (
                            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold text-primary-text transition-colors hover:bg-surface-brand focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus-ring">
                              <FileText size={18} aria-hidden="true" />
                              {uploading ? 'Đang tải tệp…' : 'Đính kèm ảnh / PDF'}
                              {attachInput}
                            </label>
                          ) : (
                            'Tệp đính kèm chưa khả dụng'
                          )}
                        </div>
                        {sendButton}
                      </div>
                    </>
                  )}
                  {pendingSend && !busy && (
                    <p className={`text-xs ${muted}`}>
                      Tin chưa được xác nhận. Thử gửi lại sẽ dùng cùng mã tin để tránh gửi trùng.{' '}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setPendingSend(null)
                          setDraft('')
                          setAttachments([])
                          setComposerError('')
                        }}
                      >
                        Hủy tin chưa gửi
                      </button>
                    </p>
                  )}
                </form>
              )}
            </>
          )}
        </section>
      </div>
      {newRequest && (
        <NewRequest
          field={field}
          price={chat.capabilities?.questionPrice}
          balance={chat.capabilities?.balance}
          onCancel={() => guard.requestAction(() => setNewRequest(false))}
          onCreated={(id) => {
            setNewRequest(false)
            void chat.refreshInbox()
            setCreatedId(id)
          }}
          renderButton={actionButton}
        />
      )}
      {hoursOpen && <MentorHoursEditor isConsole={isConsole} onClose={() => setHoursOpen(false)} />}
      {mentorCardId && <MentorCardDialog mentorId={mentorCardId} onClose={() => setMentorCardId(null)} />}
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
          </ConsoleDialog>
        ) : (
          <Modal open title="Bỏ bản nháp chưa gửi?" onClose={guard.cancelDiscard}>
            <p>Nội dung và tệp chưa gửi sẽ bị bỏ khi rời hội thoại.</p>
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
          </Modal>
        ))}
    </div>
  )
}

function NewRequest({
  field,
  price,
  balance,
  onCancel,
  onCreated,
  renderButton,
}: {
  field: string
  /** Credits the question costs and the student's balance, from the chat capabilities. */
  price?: number
  balance?: number | null
  onCancel: () => void
  onCreated: (id: string) => void
  renderButton: (props: ComponentProps<typeof StudentButton>) => React.ReactNode
}) {
  const [subjects, setSubjects] = useState<ChatSubjectOption[]>([])
  const [subject, setSubject] = useState('')
  const [needsSubject, setNeedsSubject] = useState(false)
  const [loadingSubjects, setLoadingSubjects] = useState(false)
  const [blockedNoMentor, setBlockedNoMentor] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [errorTone, setErrorTone] = useState<'danger' | 'warning'>('danger')
  const [busy, setBusy] = useState(false)
  useUnsavedActionGuard(false, busy)
  const [locked, setLocked] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const submitting = useRef(false)
  const lockedPayload = useRef<{
    title: string
    initialMessage: string
    clientRequestId: string
  } | null>(null)
  const alive = useRef(true)
  const scope = useRef(chatIdentity())
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  async function loadFallbackSubjects(fallback: ChatSubjectOption[]) {
    setLoadingSubjects(true)
    try {
      const result = await chatService.listSubjects()
      if (!alive.current || scope.current !== chatIdentity()) return
      const fetched = (result.data ?? []).filter(isSubjectOption)
      setSubjects(fetched.length > 0 ? fetched : fallback)
    } catch (cause) {
      if (!alive.current || scope.current !== chatIdentity()) return
      if (fallback.length > 0) {
        setSubjects(fallback)
      } else {
        setError(chatError(cause))
        setErrorTone('danger')
      }
    } finally {
      if (alive.current && scope.current === chatIdentity()) setLoadingSubjects(false)
    }
  }
  async function create() {
    if (submitting.current || busy || blockedNoMentor || loadingSubjects) return
    const base = lockedPayload.current ?? {
      title: title.trim(),
      initialMessage: body.trim(),
      clientRequestId: requestId.current,
    }
    if (!base.title || !base.initialMessage) return
    if (needsSubject && !subject) return
    const payload: CreateChatConversation = subject
      ? { ...base, subjectCategoryId: subject }
      : { ...base }
    lockedPayload.current = base
    submitting.current = true
    setLocked(true)
    setBusy(true)
    setError('')
    let completed = false
    try {
      const result = await chatService.createConversation(payload)
      if (alive.current && scope.current === chatIdentity()) {
        if (!result.data) throw new Error('Yêu cầu chưa được xác nhận.')
        completed = true
        void refreshCredits()
        onCreated(result.data.id)
      }
    } catch (cause) {
      if (!alive.current || scope.current !== chatIdentity()) return
      if (cause instanceof ApiError && cause.code === 'CHAT_SUBJECT_REQUIRED') {
        const wasAlreadyNeeded = needsSubject
        const incoming = extractSubjects(cause.data)
        setNeedsSubject(true)
        setError(chatError(cause))
        setErrorTone('warning')
        if (wasAlreadyNeeded) {
          setSubject('')
          void loadFallbackSubjects(incoming.length > 0 ? incoming : subjects)
        } else if (incoming.length > 0) {
          setSubjects(incoming)
        } else {
          void loadFallbackSubjects([])
        }
      } else if (cause instanceof ApiError && cause.code === 'CHAT_NO_MENTOR') {
        setBlockedNoMentor(true)
        setError(chatError(cause))
        setErrorTone('danger')
      } else {
        setError(chatError(cause))
        setErrorTone('danger')
      }
    } finally {
      if (!completed) {
        submitting.current = false
        if (alive.current && scope.current === chatIdentity()) setBusy(false)
      }
    }
  }
  return (
    <Modal
      open
      title="Tạo yêu cầu hỗ trợ"
      maxWidth={560}
      onClose={() => {
        if (!busy) onCancel()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void create()
        }}
        className="space-y-4"
      >
        {error && (
          <StudentNotice tone={errorTone} role="alert">
            {error}
          </StudentNotice>
        )}
        <label className="block text-sm font-semibold text-text-heading">
          Tiêu đề
          <input
            required
            aria-label="Tiêu đề yêu cầu"
            maxLength={200}
            className={`mt-1 ${field}`}
            value={title}
            disabled={busy || locked}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="block text-sm font-semibold text-text-heading">
          Bài toán hoặc câu hỏi
          <div className="mt-1">
            <FormulaTextarea
              required
              ariaLabel="Nội dung yêu cầu"
              rows={5}
              maxLength={MAX_BODY_LENGTH}
              unstyled
              className={field}
              value={body}
              disabled={busy || locked}
              onValueChange={setBody}
            />
          </div>
        </label>
        <FormulaPreview text={body} className="border-line font-normal text-text-heading" />
        {needsSubject && (
          <SubjectChipGroup
            subjects={subjects}
            value={subject}
            onChange={setSubject}
            disabled={busy || blockedNoMentor || loadingSubjects}
            loading={loadingSubjects}
          />
        )}
        <p className="text-[13px] text-text-body">
          Bạn có thể đính kèm ảnh hoặc PDF sau khi tạo hội thoại.
        </p>
        {price !== undefined && price > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-hover px-4 py-3 text-[13px] text-text-body">
            <span className="inline-flex items-center gap-1.5">
              Câu hỏi này dùng <CreditAmount value={price} />
              {balance !== undefined && balance !== null && <span className="text-text-muted">· bạn có {balance.toLocaleString('vi-VN')}</span>}
            </span>
            <span className="text-text-muted">Chỉ trừ khi mentor trả lời; sau 24 giờ chưa có trả lời sẽ hoàn lại.</span>
          </div>
        )}
        <div className="flex justify-end gap-3">
          {renderButton({
            appearance: 'outline',
            disabled: busy,
            onClick: onCancel,
            children: 'Hủy',
          })}
          {renderButton({
            type: 'submit',
            disabled:
              busy ||
              blockedNoMentor ||
              loadingSubjects ||
              !title.trim() ||
              !body.trim() ||
              (needsSubject && !subject),
            children: busy
              ? 'Đang tạo…'
              : locked && !blockedNoMentor && errorTone === 'danger' && (!needsSubject || Boolean(subject))
                ? 'Thử tạo lại'
                : 'Tạo yêu cầu',
          })}
        </div>
      </form>
    </Modal>
  )
}
