import { useRef, useState } from 'react'
import Button from '../button'
import ConsoleDialog from '../dialog'
import DateField from '../date-field'
import DateTimeField from '../date-time-field'
import Notice from '../notice'
import SelectField from '../select-field'
import Status from '../status'
import ConfirmDialog from '../confirm-dialog'
import { FilterSelect, SearchInput } from '../filter-toolbar'
import ScheduleResourceState from './schedule-resource-state'
import AvailabilityCalendar from './availability-calendar'
import AbsenceReports from './absence-reports'
import { ConsoleSubTabsList, ConsoleSubTabsTrigger, ConsoleTabs, ConsoleTabsContent } from '../tabs'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getPendingAbsenceReports } from '../../../services/absenceReportService'
import { addLocalDays, localDateTimeToInstant, localToday } from '../../../lib/scheduling'
import { formatDdMmYyyy, formatClockAndDayMonth } from '../../../lib/liveScheduleFormat'
import { getErrorMessage } from '../../../lib/errors'
import { closeAvailabilityRound, getAvailabilityRound, getAvailabilityRounds, openAvailabilityRound, remindAvailabilityRound } from '../../../services/availabilityRegistrationService'

const roundLabel = (round: { startDate: string; endDate: string }) => `${formatDdMmYyyy(round.startDate)} – ${formatDdMmYyyy(round.endDate)}`
const mailLabels: Record<string, string> = { PENDING: 'Email đang chờ gửi', SENDING: 'Đang gửi email', SENT: 'Đã gửi email', FAILED: 'Gửi email lỗi', SKIPPED: 'Không gửi email (mô phỏng)' }

type SubTab = 'round' | 'absences'

/** Teachers' free-time rounds, with the chosen round's figures and the busy reports waiting under it as two tabs. */
export default function AvailabilityRoundsPanel({ onOpenDate }: { onOpenDate: (date: string) => void }) {
  const rounds = useScheduleResource('availability-rounds', getAvailabilityRounds)
  const absences = useScheduleResource('pending-absence-reports', getPendingAbsenceReports)
  const pendingAbsences = absences.data?.length ?? 0
  const [pickedSubTab, setPickedSubTab] = useState<SubTab | null>(null)
  const [chosen, setChosen] = useState('')
  const roundId = chosen || rounds.data?.[0]?.id || ''
  const detail = useScheduleResource(roundId ? `availability-round:${roundId}` : null, () => getAvailabilityRound(roundId))
  const [opening, setOpening] = useState(false)
  const [closing, setClosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [registrationFilter, setRegistrationFilter] = useState('all')
  const [teacherId, setTeacherId] = useState('')
  const reload = () => { rounds.reload(); detail.reload() }
  const teachers = detail.data?.teachers ?? []
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
  const visible = teachers.filter((teacher) => normalize(teacher.teacherName).includes(normalize(query.trim()))
    && (registrationFilter === 'all' || (registrationFilter === 'pending' && !teacher.submittedAt)
      || (registrationFilter === 'submitted' && Boolean(teacher.submittedAt)) || (registrationFilter === 'failed' && teacher.mailState === 'FAILED')))
  const selected = visible.find((teacher) => teacher.teacherId === teacherId) ?? visible.find((teacher) => teacher.submittedAt) ?? visible[0]
  const round = detail.data?.round
  // With no round there are no figures to show, so the busy reports are the only tab.
  const subTab: SubTab = round ? pickedSubTab ?? 'round' : 'absences'
  const run = async (action: 'close' | 'remind') => {
    if (!round) return
    setBusy(true); setError(''); setMessage('')
    try {
      if (action === 'close') { await closeAvailabilityRound(round.id); setMessage('Đã đóng đăng ký. Các lịch đã gửi vẫn được dùng để xếp live.'); setClosing(false) }
      else { const result = await remindAvailabilityRound(round.id); setMessage(`Đã xếp ${result.queued} email nhắc vào hàng đợi. Chỉ nhắc người chưa đăng ký; mỗi người tối đa một email trong một giờ.`) }
      reload()
    } catch (reason) { setError(getErrorMessage(reason)) } finally { setBusy(false) }
  }
  return (
    <section aria-label="Đăng ký lịch rảnh" className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-text-primary">Đăng ký lịch rảnh</h2>
        <div className="flex items-center gap-2">
          <Button appearance="outline" onClick={reload}>Làm mới</Button>
          <Button onClick={() => setOpening(true)}>Mở đăng ký lịch rảnh</Button>
        </div>
      </header>
      {message && <Notice tone="info">{message}</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}
      <ScheduleResourceState status={rounds.status} errorMessage={rounds.errorMessage} onRetry={rounds.reload} empty={rounds.data?.length === 0} emptyMessage="Chưa có đợt đăng ký lịch rảnh.">
        <div className="overflow-hidden rounded-xl border border-card-border bg-card-background">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border px-4 py-3">
            <div className="w-full min-w-0 sm:max-w-md">
              <SelectField ariaLabel="Đợt đăng ký" value={roundId} onChange={(id) => { setChosen(id); setTeacherId(''); setMessage(''); setError('') }}
                options={(rounds.data ?? []).map((item) => ({ id: item.id, label: `${roundLabel(item)} · ${item.status === 'OPEN' ? 'Đang mở' : item.status === 'EXPIRED' ? 'Hết hạn' : 'Đã đóng'}` }))} />
            </div>
            {round?.status === 'OPEN' && <div className="flex flex-wrap gap-2">
              <Button size="sm" appearance="outline" disabled={busy} onClick={() => void run('remind')}>Gửi email nhắc</Button>
              <Button size="sm" appearance="outline" disabled={busy} onClick={() => setClosing(true)}>Đóng đăng ký</Button>
            </div>}
          </div>
          <ScheduleResourceState status={detail.status} errorMessage={detail.errorMessage} onRetry={detail.reload} inset>
            <div className="grid min-w-0 xl:grid-cols-[280px_minmax(0,1fr)]">
              <aside aria-label="Danh sách giảng viên đăng ký" className="flex max-h-[430px] min-h-0 min-w-0 flex-col border-b border-card-border xl:border-r xl:border-b-0">
                <div className="space-y-2 border-b border-card-border p-3">
                  <div className="flex items-center justify-between text-sm"><h3 className="font-medium text-text-primary">Giảng viên</h3><span className="text-text-tertiary">{visible.length}/{teachers.length}</span></div>
                  <SearchInput value={query} onChange={setQuery} placeholder="Tìm giảng viên…" ariaLabel="Tìm giảng viên đăng ký lịch" />
                  <FilterSelect ariaLabel="Trạng thái đăng ký" value={registrationFilter} onChange={setRegistrationFilter} options={[
                    { id: 'all', label: 'Tất cả trạng thái' }, { id: 'pending', label: 'Chưa đăng ký' },
                    { id: 'submitted', label: 'Đã đăng ký' }, { id: 'failed', label: 'Gửi email lỗi' },
                  ]} />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {visible.map((teacher) => <button key={teacher.teacherId} type="button" aria-pressed={selected?.teacherId === teacher.teacherId}
                    onClick={() => setTeacherId(teacher.teacherId)} className="flex w-full cursor-pointer flex-col gap-1 border-b border-l-2 border-card-border border-l-transparent px-3 py-3 text-left text-sm last:border-b-0 hover:bg-background-gray-secondary aria-pressed:border-l-brand-500 aria-pressed:bg-background-gray-secondary">
                    <span className="font-medium text-text-primary">{teacher.teacherName}{!teacher.active && ' · Ngừng hoạt động'}</span>
                    <div className="flex w-full flex-wrap items-center justify-between gap-1">
                      <Status tone={teacher.submittedAt ? 'success' : 'neutral'}>{teacher.submittedAt ? teacher.slots.length ? `${teacher.slots.length} khung giờ` : 'Không có giờ rảnh' : 'Chưa đăng ký'}</Status>
                      <span className="text-xs text-text-tertiary">{mailLabels[teacher.mailState] ?? teacher.mailState}</span>
                    </div>
                    {teacher.mailError && <span className="text-xs text-badge-danger-text">{teacher.mailError}</span>}
                  </button>)}
                  {visible.length === 0 && <p className="p-4 text-sm text-text-secondary">Không tìm thấy giảng viên.</p>}
                </div>
              </aside>
              {round && !selected && <div className="flex min-h-60 items-center justify-center p-6 text-sm text-text-tertiary">Không có giảng viên phù hợp với bộ lọc.</div>}
              {round && selected && <div className="min-w-0 p-3">
                <AvailabilityCalendar key={`${round.id}:${selected.teacherId}`} startDate={round.startDate} endDate={round.endDate} slots={selected.slots}
                  heading={<><h3 className="text-sm font-semibold text-text-primary">{selected.teacherName}</h3><Status tone={selected.submittedAt ? 'success' : 'neutral'}>{selected.submittedAt ? selected.slots.length ? `${selected.slots.length} khung giờ` : 'Không có giờ rảnh' : 'Chưa đăng ký'}</Status></>}
                  busy={(detail.data?.busy ?? []).filter((item) => item.teacherId === selected.teacherId).map((item) => ({ ...item, status: 'SCHEDULED' }))} />
              </div>}
            </div>
          </ScheduleResourceState>
        </div>
      </ScheduleResourceState>
      <ConsoleTabs value={subTab} onValueChange={(value) => setPickedSubTab(value as SubTab)}>
        <ConsoleSubTabsList aria-label="Chi tiết đợt và báo bận">
          {round && <ConsoleSubTabsTrigger value="round">Chi tiết đợt{round.failed > 0 && <span className="text-badge-danger-text">· {round.failed} email lỗi</span>}</ConsoleSubTabsTrigger>}
          <ConsoleSubTabsTrigger value="absences">
            Báo bận
            {pendingAbsences > 0 && <span className="rounded-full bg-badge-error-background px-1.5 text-xs font-semibold text-badge-danger-text tabular-nums">{pendingAbsences}</span>}
          </ConsoleSubTabsTrigger>
        </ConsoleSubTabsList>
        {round && <ConsoleTabsContent value="round" className="pt-3">
          <dl className="grid gap-3 rounded-xl border border-card-border bg-card-background p-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-text-tertiary">Giảng viên đã đăng ký</dt><dd className="mt-1 font-medium text-text-primary">{round.submitted}/{round.total}</dd></div>
            <div><dt className="text-xs text-text-tertiary">Hạn đăng ký</dt><dd className="mt-1 font-medium text-text-primary">{formatClockAndDayMonth(round.deadline)}</dd></div>
            <div><dt className="text-xs text-text-tertiary">Email đã gửi</dt><dd className="mt-1 font-medium text-text-primary">{round.sent}</dd></div>
          </dl>
        </ConsoleTabsContent>}
        <ConsoleTabsContent value="absences" className="pt-3">
          <AbsenceReports resource={absences} onOpenDate={onOpenDate} />
        </ConsoleTabsContent>
      </ConsoleTabs>
      {opening && <OpenRoundDialog onClose={() => setOpening(false)} onOpened={(id) => { setChosen(id); setOpening(false); rounds.reload(); setMessage('Đã mở đăng ký cho tất cả giảng viên đang hoạt động. Email mời đang chờ gửi.') }} />}
      {closing && <ConfirmDialog title="Đóng đăng ký lịch rảnh?" description="Giảng viên sẽ không thể gửi hoặc sửa đăng ký. Các lịch đã gửi vẫn được dùng để xếp live." confirmLabel="Đóng đăng ký" cancelLabel="Quay lại" busy={busy} onCancel={() => setClosing(false)} onConfirm={() => void run('close')} />}
    </section>
  )
}

function OpenRoundDialog({ onClose, onOpened }: { onClose: () => void; onOpened: (id: string) => void }) {
  const [start, setStart] = useState(localToday)
  const [end, setEnd] = useState(() => addLocalDays(localToday(), 30))
  const [deadline, setDeadline] = useState(() => `${addLocalDays(localToday(), 3)}T18:00`)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef<{ fingerprint: string; id: string } | null>(null)
  const submit = async () => {
    if (!start || !end || !deadline || start > end) { setError('Chọn khoảng ngày và hạn đăng ký hợp lệ.'); return }
    const [date, clock] = deadline.split('T')
    const [h, m] = clock.split(':').map(Number)
    const due = localDateTimeToInstant(date, h, m)
    if (Date.parse(due) <= Date.now()) { setError('Hạn đăng ký phải ở tương lai.'); return }
    const fingerprint = `${start}|${end}|${due}`
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() }
    setBusy(true); setError('')
    try { const result = await openAvailabilityRound({ requestId: request.current.id, startDate: start, endDate: end, deadline: due }); onOpened(result.id) }
    catch (reason) { setError(getErrorMessage(reason)) } finally { setBusy(false) }
  }
  return <ConsoleDialog open title="Mở đăng ký lịch rảnh" onClose={onClose} dismissable={!busy} onSubmit={(event) => { event.preventDefault(); void submit() }} footer={<><Button appearance="outline" disabled={busy} onClick={onClose}>Hủy</Button><Button type="submit" disabled={busy}>{busy ? 'Đang mở…' : 'Mở đăng ký và gửi email'}</Button></>}>
    <div className="space-y-4">
      <Notice tone="info">Email mời sẽ được gửi đến tất cả giảng viên đang hoạt động. Giảng viên đăng ký các ngày và khung giờ có thể dạy trong khoảng này.</Notice>
      {error && <Notice tone="danger">{error}</Notice>}
      <DateField label="Từ ngày" value={start} min={localToday()} onChange={setStart} disabled={busy} required />
      <DateField label="Đến ngày" value={end} min={start} onChange={setEnd} disabled={busy} required />
      <DateTimeField label="Hạn đăng ký (giờ Việt Nam)" value={deadline} onChange={setDeadline} disabled={busy} required />
    </div>
  </ConsoleDialog>
}
