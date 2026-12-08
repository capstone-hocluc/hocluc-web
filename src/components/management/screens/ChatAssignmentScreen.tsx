import SelectField from '../../console/select-field'
import { useEffect, useRef, useState } from 'react'
import { AUTH_TOKENS_EVENT, ApiError, getAccessToken, type ApiResponse } from '../../../lib/api'
import { useCurrentUser } from '../../../hooks/useCurrentUser'
import { useUnsavedActionGuard } from '../../../hooks/useUnsavedActionGuard'
import { chatService } from '../../../services/chatService'
import type { ChatManagementConversation, ChatPerson, ChatStatus } from '../../../types/chat'
import Button from '../../console/button'
import Dialog from '../../console/dialog'
import Field, { fieldControlClass, textareaControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import Status from '../../console/status'
import ConfirmDialog from '../../console/confirm-dialog'
import { ChatAvatar } from '../../console/chat-presentation'
import { ArrowLeft, BookOpen, Clock, RefreshCw, Search, User, Users } from '../../console/icons'

interface ChatAssignmentScreenProps {
  role: string
  conversationId?: string
  onSelectConversation: (id?: string) => void
}

const statuses: Record<ChatStatus, string> = { OPEN: 'Chờ hỗ trợ', IN_PROGRESS: 'Đang hỗ trợ', RESOLVED: 'Đã hoàn thành' }
const statusTone: Record<ChatStatus, 'warning' | 'info' | 'success'> = { OPEN: 'warning', IN_PROGRESS: 'info', RESOLVED: 'success' }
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
const clock = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' })
const shortDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' })
const fullDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
function relativeTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  return sameDay ? clock.format(date) : shortDate.format(date)
}

type QueueTab = 'all' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
const queueTabs: { id: QueueTab; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'OPEN', label: 'Chờ hỗ trợ' },
  { id: 'IN_PROGRESS', label: 'Đang hỗ trợ' },
  { id: 'RESOLVED', label: 'Hoàn thành' },
]

// NextAdmin chats layout: one rounded container, inbox sidebar with avatar rows
// and filter tabs, detail panel with a compact header. Management metadata only.
export default function ChatAssignmentScreen({ role, conversationId, onSelectConversation }: ChatAssignmentScreenProps) {
  const { profile } = useCurrentUser()
  const [identity, setIdentity] = useState(tokenIdentity)
  const identityRef = useRef(identity)
  const allowed = !!identity && !!profile?.id && ['STAFF', 'ADMINISTRATOR', 'MANAGER'].includes(role)
  const canAssign = role === 'STAFF' || role === 'ADMINISTRATOR'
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
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Phân công Mentor</h1>
          <p className="mt-1 text-sm text-text-tertiary">
            {role === 'MANAGER' ? 'Theo dõi trạng thái xử lý và Mentor phụ trách.' : 'Phân công Mentor để xử lý yêu cầu hỗ trợ.'}
            {' '}Nội dung hội thoại chỉ dành cho học sinh và Mentor phụ trách.
          </p>
        </div>
        <Button appearance="outline" size="sm" aria-label="Tải lại hàng đợi" onClick={() => setRefresh((value) => value + 1)}>
          <RefreshCw size={15} />
          Tải lại
        </Button>
      </div>

      <div className="flex h-[calc(100dvh-230px)] min-h-[540px] w-full overflow-hidden rounded-xl border border-card-border bg-card-background">
        {/* ─── Inbox sidebar ─── */}
        <section
          aria-label="Hàng đợi Hỏi Mentor"
          className={`flex w-full min-w-0 flex-col border-r border-card-border md:w-[340px] md:shrink-0 ${conversationId ? 'hidden md:flex' : 'flex'}`}
        >
          <div className="space-y-3 border-b border-card-border p-4">
            <label className="relative block">
              <Search size={16} className="absolute left-3 top-3 text-text-tertiary" />
              <input
                aria-label="Tìm yêu cầu"
                className={`${fieldControlClass} pl-9`}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm tiêu đề hoặc học sinh…"
              />
            </label>
            <div className="flex items-center justify-between gap-1 rounded-lg bg-background-gray-secondary p-1" role="tablist" aria-label="Lọc theo trạng thái">
              {queueTabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={`rounded-md px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${tab === item.id ? 'bg-card-background text-text-primary shadow-sm' : 'text-text-tertiary hover:text-text-secondary'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <SelectField
              ariaLabel="Môn học"
              triggerClassName={fieldControlClass}
              value={subject}
              onChange={(nextValue) => setSubject(nextValue)}
              options={[
                { id: '', label: 'Tất cả môn học' },
                ...subjects.map((item) => ({ id: String(item.id), label: item.name })),
              ]}
            />
          </div>

          <div className="min-h-0 flex-1 app-scroll overflow-y-auto" aria-busy={loading}>
            {listError && (
              <div className="p-4">
                <Notice tone="danger">{listError}<Button size="sm" appearance="ghost" onClick={() => setRefresh((value) => value + 1)}>Thử lại</Button></Notice>
              </div>
            )}
            {rows.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectConversation(item.id)}
                aria-pressed={conversationId === item.id}
                className={`flex w-full items-start gap-3 border-b border-card-border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-input-primary-focus-border ${conversationId === item.id ? 'bg-primary-50' : 'hover:bg-background-gray-secondary'}`}
              >
                <ChatAvatar name={item.student.displayName} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-text-primary">{item.student.displayName}</span>
                    <time dateTime={item.updatedAt} className="shrink-0 text-xs tabular-nums text-text-tertiary">{relativeTime(item.updatedAt)}</time>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-text-secondary">{item.title}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Status tone={statusTone[item.status]} className="text-xs">{statuses[item.status]}</Status>
                    <span className="truncate text-xs text-text-tertiary">{item.mentor?.displayName || 'Chưa phân công'}</span>
                  </div>
                </div>
              </button>
            ))}
            {loading && rows.length === 0 && (
              <div className="space-y-3 p-4" role="status" aria-label="Đang tải yêu cầu">
                {[...Array(5)].map((_, index) => (
                  <div key={index} className="flex animate-pulse items-start gap-3">
                    <div className="size-10 shrink-0 rounded-full bg-background-gray-tertiary" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-2/3 rounded bg-background-gray-tertiary" />
                      <div className="h-3 w-full rounded bg-background-gray-tertiary" />
                      <div className="h-3 w-1/2 rounded bg-background-gray-tertiary" />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!loading && !listError && rows.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <Users size={28} className="text-text-tertiary" />
                <p className="text-sm text-text-tertiary">Không có yêu cầu phù hợp.</p>
              </div>
            )}
            {list.scope === scope && list.cursor && (
              <div className="p-4">
                <Button appearance="outline" size="sm" className="w-full" disabled={loading} onClick={() => void loadMore()}>
                  {loading ? 'Đang tải…' : 'Tải thêm yêu cầu'}
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* ─── Detail panel ─── */}
        <section
          aria-label="Thông tin yêu cầu"
          className={`flex min-h-0 min-w-0 flex-1 flex-col ${conversationId ? 'flex' : 'hidden md:flex'}`}
        >
          {!conversationId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-background-gray-secondary">
                <Users size={24} className="text-text-tertiary" />
              </div>
              <p className="text-sm text-text-tertiary">Chọn yêu cầu để xem trạng thái và Mentor phụ trách.</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center justify-between gap-3 border-b border-card-border px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <Button appearance="ghost" size="icon" aria-label="Quay lại hàng đợi" className="md:hidden" onClick={() => onSelectConversation()}>
                    <ArrowLeft size={18} />
                  </Button>
                  {current && <ChatAvatar name={current.student.displayName} />}
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-text-primary">{current?.title || 'Đang tải…'}</h2>
                    {current && (
                      <p className="mt-0.5 truncate text-xs text-text-tertiary">
                        {current.student.displayName} · {current.subjectName || 'Chưa có môn học'}
                      </p>
                    )}
                  </div>
                </div>
                {current && (
                  <div className="flex shrink-0 items-center gap-2">
                    <Status tone={statusTone[current.status]}>{statuses[current.status]}</Status>
                    {canAssign && current.status !== 'RESOLVED' && (
                      <Button size="sm" disabled={assigning} onClick={() => { setAssignmentError(''); setMentorSearch(''); setReason(''); setAssignOpen(true) }}>
                        {current.mentor ? 'Đổi Mentor' : 'Phân công Mentor'}
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="min-h-0 flex-1 app-scroll overflow-y-auto p-5">
                {detailLoading && (
                  <div className="space-y-4" role="status" aria-label="Đang tải thông tin">
                    <div className="h-5 w-1/3 animate-pulse rounded bg-background-gray-tertiary" />
                    <div className="grid gap-4 sm:grid-cols-2">
                      {[...Array(4)].map((_, index) => (
                        <div key={index} className="space-y-2 rounded-lg border border-card-border p-4">
                          <div className="h-3 w-1/2 animate-pulse rounded bg-background-gray-tertiary" />
                          <div className="h-4 w-3/4 animate-pulse rounded bg-background-gray-tertiary" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {detailError && <Notice tone="danger">{detailError}<Button size="sm" appearance="ghost" onClick={() => setRefresh((value) => value + 1)}>Thử lại</Button></Notice>}
                {current && (
                  <div className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <InfoTile icon={<User size={16} />} label="Học sinh" value={current.student.displayName} />
                      <InfoTile icon={<Users size={16} />} label="Mentor phụ trách" value={current.mentor?.displayName || 'Chưa phân công'} muted={!current.mentor} />
                      <InfoTile icon={<Clock size={16} />} label="Cập nhật lần cuối" value={fullDate.format(new Date(current.updatedAt))} />
                      <InfoTile icon={<BookOpen size={16} />} label="Môn học" value={current.subjectName || 'Chưa có thông tin'} />
                    </div>

                    {current.mentor && (
                      <div className="rounded-lg border border-card-border bg-background-gray-primary p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-text-tertiary">Mentor đang phụ trách</p>
                        <div className="mt-3 flex items-center gap-3">
                          <ChatAvatar name={current.mentor.displayName} small />
                          <div>
                            <p className="text-sm font-semibold text-text-primary">{current.mentor.displayName}</p>
                            <p className="text-xs text-text-tertiary">Được phân công xử lý yêu cầu này</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {!current.mentor && current.status !== 'RESOLVED' && canAssign && (
                      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-card-border bg-background-gray-primary px-6 py-10 text-center">
                        <div className="flex size-12 items-center justify-center rounded-full bg-badge-warning-background">
                          <User size={22} className="text-badge-warning-text" />
                        </div>
                        <p className="text-sm font-medium text-text-primary">Yêu cầu chưa được phân công</p>
                        <p className="max-w-xs text-xs text-text-tertiary">Chọn Mentor phù hợp để bắt đầu hỗ trợ học sinh. Học sinh sẽ nhận thông báo khi có Mentor phụ trách.</p>
                        <Button size="sm" onClick={() => { setAssignmentError(''); setMentorSearch(''); setReason(''); setAssignOpen(true) }}>Phân công Mentor</Button>
                      </div>
                    )}

                    {current.status === 'RESOLVED' && (
                      <div className="flex items-center gap-3 rounded-lg border border-card-border bg-badge-success-background/40 p-4">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-badge-success-background">
                          <Users size={16} className="text-badge-success-text" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-text-primary">Yêu cầu đã hoàn thành</p>
                          <p className="text-xs text-text-tertiary">Mentor đã xử lý xong yêu cầu hỗ trợ này.</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* ─── Assignment dialog ─── */}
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
          <Field label="Lý do phân công"><textarea className={textareaControlClass} required maxLength={1000} value={reason} disabled={assigning} onChange={(event) => setReason(event.target.value)} /></Field>
        </div>
      </Dialog>
      {guard.hasPendingAction && <ConfirmDialog title="Bỏ thay đổi phân công?" description="Thông tin phân công chưa được lưu." cancelLabel="Tiếp tục chỉnh sửa" confirmLabel="Bỏ thay đổi" onCancel={guard.cancelDiscard} onConfirm={() => { setReason(''); setMentorId(''); setAssignOpen(false); guard.confirmDiscard() }} />}
    </div>
  )
}

function InfoTile({ icon, label, value, muted = false }: { icon: React.ReactNode; label: string; value: string; muted?: boolean }) {
  return (
    <div className="rounded-lg border border-card-border p-4">
      <div className="flex items-center gap-2 text-text-tertiary">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className={`mt-2 break-words text-sm font-semibold ${muted ? 'text-text-tertiary' : 'text-text-primary'}`}>{value}</p>
    </div>
  )
}