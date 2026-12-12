import SelectField from '../../console/select-field'
import { useEffect, useRef, useState } from 'react'
import { AUTH_TOKENS_EVENT, ApiError, getAccessToken, type ApiResponse } from '../../../lib/api'
import { useCurrentUser } from '../../../hooks/useCurrentUser'
import { useUnsavedActionGuard } from '../../../hooks/useUnsavedActionGuard'
import { chatService } from '../../../services/chatService'
import type { ChatManagementConversation, ChatPerson } from '../../../types/chat'
import Button from '../../console/button'
import Dialog from '../../console/dialog'
import Field, { fieldControlClass, textareaControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import ChatQueueDetail from '../chat-queue/chat-queue-detail'
import ConfirmDialog from '../../console/confirm-dialog'
import ChatQueueInbox from '../chat-queue/chat-queue-inbox'
import type { QueueTab } from '../chat-queue/chat-queue-labels'
import { RefreshCw } from '../../console/icons'

interface ChatAssignmentScreenProps {
  role: string
  conversationId?: string
  onSelectConversation: (id?: string) => void
}

const validId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
function tokenIdentity() {
  const token = getAccessToken()
  if (!token) return ''
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (!payload.sub) return 'authenticated'
    return `${payload.sub}:${payload.role ?? ''}`
  }
  catch { return 'authenticated' }
}
function data<T>(response: ApiResponse<T>): T {
  if (!response.success || response.data === undefined) throw new Error(response.message || 'Không tải được dữ liệu.')
  return response.data
}
function failure(error: unknown) {
  if (error instanceof ApiError && [404, 501, 503].includes(error.status)) return 'Dịch vụ Hỏi Mentor chưa sẵn sàng.'
  if (error instanceof ApiError && error.status === 403) return 'Bạn không có quyền xem yêu cầu này.'
  return error instanceof Error ? error.message : 'Không tải được dữ liệu. Vui lòng thử lại.'
}

export default function ChatAssignmentScreen({ role, conversationId, onSelectConversation }: ChatAssignmentScreenProps) {
  const { profile } = useCurrentUser()
  const [identity, setIdentity] = useState(tokenIdentity)
  const identityRef = useRef(identity)
  const allowed = !!identity && !!profile?.id && ['STAFF', 'ADMINISTRATOR', 'MANAGER'].includes(role)
  const canAssign = role === 'STAFF' || role === 'MANAGER' || role === 'ADMINISTRATOR'
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<QueueTab>('all')
  const [subject, setSubject] = useState('')
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([])
  const [list, setList] = useState<{ scope: string; items: ChatManagementConversation[]; cursor: string | null }>({ scope: '', items: [], cursor: null })
  const [loading, setLoading] = useState(false)
  const [listError, setListError] = useState('')
  const [detail, setDetail] = useState<{ scope: string; value: ChatManagementConversation } | null>(null)
  const [detailError, setDetailError] = useState('')
  const [detailLoading, setDetailLoading] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [assignOpen, setAssignOpen] = useState(false)
  const [mentorSearch, setMentorSearch] = useState('')
  const [mentors, setMentors] = useState<ChatPerson[]>([])
  const [mentorCursor, setMentorCursor] = useState<string | null>(null)
  const [mentorId, setMentorId] = useState('')
  const [reason, setReason] = useState('')
  const [mentorLoading, setMentorLoading] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const listEpoch = useRef(0)
  const detailEpoch = useRef(0)
  const mentorEpoch = useRef(0)
  const actor = `${profile?.id ?? ''}|${identity}|${role}`
  const status = tab === 'all' ? '' : tab
  const scope = `${actor}|${search}|${status}|${subject}`
  const detailScope = `${actor}|${conversationId ?? ''}`
  const current = detail?.scope === detailScope ? detail.value : null
  const rows = list.scope === scope ? list.items : []
  const guard = useUnsavedActionGuard(assignOpen && (!!mentorId || !!reason.trim()), assigning)
  const { cancelDiscard } = guard
  const closeAssignment = () => guard.requestAction(() => { setAssignOpen(false); setMentorId(''); setReason('') })

  useEffect(() => {
    const syncIdentity = () => {
      const next = tokenIdentity()
      if (next === identityRef.current) return
      identityRef.current = next
      ++listEpoch.current; ++detailEpoch.current; ++mentorEpoch.current
      setIdentity(next); setList({ scope: '', items: [], cursor: null }); setDetail(null)
      setAssignOpen(false); setMentors([]); setMentorId(''); setReason(''); setAssignmentError('')
      cancelDiscard()
    }
    window.addEventListener(AUTH_TOKENS_EVENT, syncIdentity)
    window.addEventListener('storage', syncIdentity)
    return () => { window.removeEventListener(AUTH_TOKENS_EVENT, syncIdentity); window.removeEventListener('storage', syncIdentity) }
  }, [cancelDiscard])

  useEffect(() => {
    let active = true
    if (allowed) void chatService.listSubjects().then((response) => { if (active) setSubjects(data(response)) }).catch(() => { if (active) setSubjects([]) })
    return () => { active = false }
  }, [allowed, actor])

  useEffect(() => {
    const epoch = ++listEpoch.current
    queueMicrotask(() => { if (epoch === listEpoch.current) { setLoading(allowed); setListError('') } })
    if (!allowed) return
    const timer = window.setTimeout(() => {
      void chatService.listManagementConversations({ search: search.trim() || undefined, status: status || undefined, subjectCategoryId: subject || undefined, limit: 25 }).then((response) => {
        if (epoch !== listEpoch.current) return
        const page = data(response)
        setList({ scope, items: page.items, cursor: page.nextCursor })
      }).catch((error: unknown) => { if (epoch === listEpoch.current) { setList({ scope, items: [], cursor: null }); setListError(failure(error)) } }).finally(() => { if (epoch === listEpoch.current) setLoading(false) })
    }, 250)
    return () => { window.clearTimeout(timer); listEpoch.current = epoch + 1 }
  }, [allowed, role, search, status, subject, scope, refresh])

  useEffect(() => {
    const epoch = ++detailEpoch.current
    queueMicrotask(() => {
      if (epoch !== detailEpoch.current) return
      setDetail(null); setDetailError(''); setAssignOpen(false); setAssignmentError(''); setDetailLoading(false)
      if (!allowed || !conversationId) return
      if (!validId(conversationId)) { setDetailError('Mã yêu cầu không hợp lệ.'); return }
      setDetailLoading(true)
      void chatService.getManagementConversation(conversationId).then((response) => {
        if (epoch === detailEpoch.current) setDetail({ scope: detailScope, value: data(response) })
      }).catch((error: unknown) => { if (epoch === detailEpoch.current) setDetailError(failure(error)) }).finally(() => { if (epoch === detailEpoch.current) setDetailLoading(false) })
    })
    return () => { detailEpoch.current = epoch + 1 }
  }, [allowed, conversationId, detailScope, refresh])

  useEffect(() => {
    const epoch = ++mentorEpoch.current
    queueMicrotask(() => { if (epoch === mentorEpoch.current) { setMentors([]); setMentorCursor(null); setMentorId(''); setMentorLoading(assignOpen && canAssign) } })
    if (!assignOpen || !canAssign) return
    const timer = window.setTimeout(() => {
      void chatService.listMentors({ conversationId, search: mentorSearch.trim() || undefined, limit: 25 }).then((response) => {
        if (epoch !== mentorEpoch.current) return
        const page = data(response)
        setMentors(page.items); setMentorCursor(page.nextCursor)
      }).catch((error: unknown) => { if (epoch === mentorEpoch.current) setAssignmentError(failure(error)) }).finally(() => { if (epoch === mentorEpoch.current) setMentorLoading(false) })
    }, 250)
    return () => { window.clearTimeout(timer); mentorEpoch.current = epoch + 1 }
  }, [assignOpen, canAssign, mentorSearch, role, conversationId])

  async function loadMore() {
    if (loading || list.scope !== scope || !list.cursor) return
    const epoch = listEpoch.current
    setLoading(true); setListError('')
    try {
      const page = data(await chatService.listManagementConversations({ search: search.trim() || undefined, status: status || undefined, subjectCategoryId: subject || undefined, cursor: list.cursor, limit: 25 }))
      if (epoch === listEpoch.current) setList((previous) => ({ scope, items: [...previous.items, ...page.items.filter((item) => !previous.items.some((old) => old.id === item.id))], cursor: page.nextCursor }))
    } catch (error) { if (epoch === listEpoch.current) setListError(failure(error)) }
    finally { if (epoch === listEpoch.current) setLoading(false) }
  }
  async function loadMoreMentors() {
    if (mentorLoading || !mentorCursor) return
    const epoch = mentorEpoch.current
    setMentorLoading(true)
    try {
      if (!conversationId) return
      const page = data(await chatService.listMentors({ conversationId, search: mentorSearch.trim() || undefined, cursor: mentorCursor, limit: 25 }))
      if (epoch === mentorEpoch.current) { setMentors((previous) => [...previous, ...page.items.filter((item) => !previous.some((old) => old.id === item.id))]); setMentorCursor(page.nextCursor) }
    } catch (error) { if (epoch === mentorEpoch.current) setAssignmentError(failure(error)) }
    finally { if (epoch === mentorEpoch.current) setMentorLoading(false) }
  }
  async function assign() {
    if (!current || !canAssign || assigning || !mentorId || !reason.trim()) return
    const epoch = detailEpoch.current
    setAssigning(true); setAssignmentError('')
    try {
      const updated = data(await chatService.assign(current.id, { mentorId, expectedAssignmentVersion: current.assignmentVersion, reason: reason.trim() }))
      if (epoch !== detailEpoch.current) return
      setDetail({ scope: detailScope, value: updated })
      setList((previous) => ({ ...previous, items: previous.items.map((item) => item.id === updated.id ? updated : item) }))
      setAssignOpen(false); setReason('')
    } catch (error) {
      if (epoch !== detailEpoch.current) return
      if (error instanceof ApiError && (error.code === 'MENTOR_NOT_AVAILABLE' || error.code === 'MENTOR_DAILY_LIMIT_REACHED')) {
        setAssignmentError(failure(error))
      } else if (error instanceof ApiError && error.status === 409) {
        setAssignmentError('Phân công đã thay đổi. Đang tải lại thông tin; hãy kiểm tra rồi phân công lại.')
        try {
          const updated = data(await chatService.getManagementConversation(current.id))
          if (epoch === detailEpoch.current) setDetail({ scope: detailScope, value: updated })
        } catch (reloadError) { if (epoch === detailEpoch.current) { setDetail(null); setAssignmentError(failure(reloadError)) } }
      } else setAssignmentError(failure(error))
    } finally { setAssigning(false) }
  }

  if (!allowed) return <Notice tone="danger">Bạn không có quyền xem hàng đợi Hỏi Mentor.</Notice>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-text-primary">Phân công Mentor</h1>
        <Button appearance="outline" size="sm" aria-label="Tải lại hàng đợi" onClick={() => setRefresh((value) => value + 1)}>
          <RefreshCw size={15} />
          Tải lại
        </Button>
      </div>

      {/* One frame for the list and the chosen request, as in the NextAdmin chats page. */}
      <div className="grid h-[calc(100dvh-206px)] min-h-[540px] overflow-hidden rounded-xl border border-card-border bg-card-background md:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]">
        <ChatQueueInbox
          search={search}
          onSearch={setSearch}
          tab={tab}
          onTab={setTab}
          subject={subject}
          onSubject={setSubject}
          subjects={subjects}
          rows={rows}
          loading={loading}
          error={listError}
          onRetry={() => setRefresh((value) => value + 1)}
          hasMore={list.scope === scope && Boolean(list.cursor)}
          onLoadMore={() => void loadMore()}
          selectedId={conversationId}
          onSelect={onSelectConversation}
        />
        <ChatQueueDetail
          selectedId={conversationId}
          current={current}
          loading={detailLoading}
          error={detailError}
          onRetry={() => setRefresh((value) => value + 1)}
          canAssign={canAssign}
          assigning={assigning}
          onAssign={() => { setAssignmentError(''); setMentorSearch(''); setReason(''); setAssignOpen(true) }}
          onBack={() => onSelectConversation()}
        />
      </div>

      <Dialog open={assignOpen && canAssign && !!current} onClose={() => { if (!assigning) closeAssignment() }} title="Phân công Mentor" description="Chọn Mentor phụ trách và ghi lý do phân công." dismissable={!assigning} onSubmit={() => void assign()} footer={<><Button appearance="outline" disabled={assigning} onClick={closeAssignment}>Hủy</Button><Button type="submit" disabled={assigning || !mentorId || !reason.trim()}>{assigning ? 'Đang lưu…' : 'Lưu phân công'}</Button></>}>
        <div className="space-y-4">
          {assignmentError && <Notice tone="danger">{assignmentError}</Notice>}
          <Field label="Tìm Mentor"><input className={fieldControlClass} value={mentorSearch} disabled={assigning} onChange={(event) => setMentorSearch(event.target.value)} placeholder="Tên Mentor" /></Field>
          <Field label="Mentor phụ trách"><SelectField
            ariaLabel="Mentor phụ trách"
            triggerClassName={fieldControlClass}
            value={mentorId}
            required
            disabled={assigning}
            onChange={(nextValue) => setMentorId(nextValue)}
            options={[
              { id: '', label: 'Chọn Mentor' },
              ...mentors.map((mentor) => ({ id: String(mentor.id), label: mentor.displayName })),
            ]}
          /></Field>
          {mentorLoading && <p role="status" className="text-sm text-text-tertiary">Đang tải Mentor…</p>}
          {!mentorLoading && mentors.length === 0 && <p className="text-sm text-text-tertiary">Chưa tìm thấy Mentor.</p>}
          {mentorCursor && <Button size="sm" appearance="outline" disabled={mentorLoading || assigning} onClick={() => void loadMoreMentors()}>Tải thêm Mentor</Button>}
          <Field label="Lý do phân công"><textarea className={textareaControlClass} required maxLength={1000} value={reason} disabled={assigning} onChange={(event) => setReason(event.target.value)} placeholder="Nhập lý do" /></Field>
        </div>
      </Dialog>
      {guard.hasPendingAction && <ConfirmDialog title="Bỏ thay đổi phân công?" description="Thông tin phân công chưa được lưu." cancelLabel="Tiếp tục chỉnh sửa" confirmLabel="Bỏ thay đổi" onCancel={guard.cancelDiscard} onConfirm={() => { setReason(''); setMentorId(''); setAssignOpen(false); guard.confirmDiscard() }} />}
    </div>
  )
}
