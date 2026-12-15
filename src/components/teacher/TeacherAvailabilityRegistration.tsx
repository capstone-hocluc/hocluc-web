import { useEffect, useState } from 'react'
import Button from '../console/button'
import Notice from '../console/notice'
import SelectField from '../console/select-field'
import DateField from '../console/date-field'
import Status from '../console/status'
import ConsoleDialog from '../console/dialog'
import ClockSelect from '../console/schedule/clock-select'
import { isClock } from '../console/schedule/clock-options'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import { Checkbox } from '../tailgrids/core/checkbox'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import { addLocalDays } from '../../lib/scheduling'
import { formatClockAndDayMonth, formatDdMmYyyy } from '../../lib/liveScheduleFormat'
import { getErrorMessage } from '../../lib/errors'
import { getMyAvailabilityRounds, submitAvailabilityRegistration, type MyRegistration, type RegisteredSlot } from '../../services/availabilityRegistrationService'
import AvailabilityEditorCalendar from './AvailabilityEditorCalendar'
import { mergeAvailabilitySlots } from './availability-slots'

export default function TeacherAvailabilityRegistration() {
  const resource = useScheduleResource('my-availability-rounds', getMyAvailabilityRounds)
  const [chosen, setChosen] = useState(() => new URLSearchParams(window.location.search).get('availabilityRound') ?? '')
  const registrations = resource.data ?? []
  const current = registrations.find(item => item.round.id === chosen) ?? registrations.find(item => item.round.status === 'OPEN') ?? registrations[0]
  return <section aria-label="Đăng ký lịch rảnh của tôi" className="space-y-3 rounded-xl border border-card-border bg-card-background p-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-semibold text-text-primary">Đăng ký lịch rảnh</h2>
      <div className="flex flex-wrap items-center gap-2">
        {current && <SelectField ariaLabel="Đợt đăng ký lịch rảnh của tôi" className="w-full sm:w-96" value={current.round.id} onChange={setChosen}
          options={registrations.map(item => ({ id: item.round.id, label: `${formatDdMmYyyy(item.round.startDate)} – ${formatDdMmYyyy(item.round.endDate)} · ${item.round.status === 'OPEN' ? 'Đang mở' : 'Đã kết thúc'}` }))} />}
        <Button appearance="outline" size="sm" onClick={resource.reload}>Làm mới</Button>
      </div>
    </header>
    <ScheduleResourceState status={resource.status} errorMessage={resource.errorMessage} onRetry={resource.reload} empty={!registrations.length} emptyMessage="Chưa có đợt đăng ký lịch rảnh dành cho bạn.">
      {current && <RegistrationForm key={`${current.round.id}:${current.submittedAt ?? 'new'}`} registration={current} onSaved={resource.reload} />}
    </ScheduleResourceState>
  </section>
}

function RegistrationForm({ registration, onSaved }: { registration: MyRegistration; onSaved: () => void }) {
  const { round } = registration
  const initialSlots = mergeAvailabilitySlots(registration.slots)
  const initiallyUnavailable = Boolean(registration.submittedAt) && !initialSlots.length
  const [slots, setSlots] = useState(initialSlots)
  const [noAvailability, setNoAvailability] = useState(initiallyUnavailable)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<{ slot: RegisteredSlot; index: number | null } | null>(null)
  const [editError, setEditError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const open = round.status === 'OPEN' && Date.parse(round.deadline) > now
  const disabled = busy || !open
  const dirty = noAvailability !== initiallyUnavailable || JSON.stringify(slots) !== JSON.stringify(initialSlots)
  const valid = (slot: RegisteredSlot) => isClock(slot.startTime) && isClock(slot.endTime) && slot.startTime < slot.endTime && slot.date >= round.startDate && slot.date <= round.endDate
  const replaceSlots = (next: RegisteredSlot[]) => {
    const merged = mergeAvailabilitySlots(next)
    if (merged.length > 1000) { setError('Mỗi đợt tối đa 1.000 khung giờ.'); return false }
    setSlots(merged); setError(''); return true
  }
  const repeat = (week: string) => {
    const source = slots.filter(slot => slot.date >= week && slot.date <= addLocalDays(week, 6))
    const additions: RegisteredSlot[] = []
    for (let offset = 7; addLocalDays(week, offset) <= round.endDate; offset += 7) {
      for (const slot of source) {
        const date = addLocalDays(slot.date, offset)
        if (date <= round.endDate) additions.push({ ...slot, date })
      }
    }
    replaceSlots([...slots, ...additions])
  }
  const submit = async () => {
    setError('')
    if (!noAvailability && (!slots.length || !slots.every(valid))) { setError('Thêm khung giờ rảnh hợp lệ hoặc xác nhận không có giờ rảnh.'); return }
    setBusy(true)
    try {
      await submitAvailabilityRegistration(round.id, { slots: noAvailability ? [] : slots, noAvailability, expectedSubmittedAt: registration.submittedAt })
      onSaved()
    } catch (reason) { setError(getErrorMessage(reason)) } finally { setBusy(false) }
  }
  const applyEdit = () => {
    if (!editing || disabled || noAvailability) return
    if (!valid(editing.slot)) { setEditError('Chọn ngày trong đợt đăng ký và giờ kết thúc sau giờ bắt đầu.'); return }
    if (replaceSlots([...slots.filter((_, index) => index !== editing.index), editing.slot])) setEditing(null)
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
        <span>Hạn: {formatClockAndDayMonth(round.deadline)} · Giờ Việt Nam</span>
        {registration.submittedAt && <Status tone="success">Đã gửi đăng ký</Status>}
        {dirty && <Status tone="warning">Chưa lưu thay đổi</Status>}
      </div>
      {open && <div className="flex items-center gap-2">
        {dirty && <Button size="sm" appearance="outline" disabled={busy} onClick={() => { setSlots(initialSlots); setNoAvailability(initiallyUnavailable); setError('') }}>Hủy thay đổi</Button>}
        <Button size="sm" disabled={disabled} onClick={() => void submit()}>{busy ? 'Đang gửi…' : registration.submittedAt ? 'Cập nhật đăng ký' : 'Gửi đăng ký lịch rảnh'}</Button>
      </div>}
    </div>
    {!open && <Notice tone="info">Đợt đăng ký đã kết thúc. Bạn có thể xem lại các khung giờ đã gửi.</Notice>}
    {error && <Notice tone="danger">{error}</Notice>}
    {open && <p className="text-sm text-text-tertiary">Kéo trên lịch để chọn giờ rảnh; bấm vào khung giờ để sửa hoặc xóa. Manager sẽ xếp lịch live sau.</p>}
    <AvailabilityEditorCalendar startDate={round.startDate} endDate={round.endDate} slots={noAvailability ? [] : slots} disabled={disabled || noAvailability}
      onAdd={slot => { if (!disabled && !noAvailability) replaceSlots([...slots, slot]) }}
      onEdit={(slot, index) => { setEditError(''); setEditing({ slot: { ...slot }, index }) }} onRepeat={repeat} />
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary">
      <Checkbox isSelected={noAvailability} onChange={setNoAvailability} isDisabled={disabled}>Tôi không có giờ rảnh trong khoảng này</Checkbox>
      <span>{noAvailability ? 0 : slots.length} khung giờ · {noAvailability ? 0 : new Set(slots.map(slot => slot.date)).size} ngày</span>
    </div>
    <ConsoleDialog open={Boolean(editing)} onClose={() => setEditing(null)} title="Khung giờ rảnh" maxWidth={440}
      footer={<>
        {editing?.index !== null && <Button appearance="outline" variant="danger" disabled={disabled} onClick={() => { replaceSlots(slots.filter((_, index) => index !== editing?.index)); setEditing(null) }}>Xóa khung giờ</Button>}
        <Button appearance="outline" onClick={() => setEditing(null)}>Hủy</Button>
        <Button disabled={disabled} onClick={applyEdit}>{editing?.index === null ? 'Thêm khung giờ' : 'Lưu khung giờ'}</Button>
      </>}>
      {editing && <div className="space-y-4">
        {editError && <Notice tone="danger">{editError}</Notice>}
        <DateField label="Ngày rảnh" value={editing.slot.date} min={round.startDate} max={round.endDate} onChange={date => setEditing({ ...editing, slot: { ...editing.slot, date } })} />
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-sm text-text-secondary"><span>Bắt đầu</span><ClockSelect ariaLabel="Bắt đầu giờ rảnh" value={editing.slot.startTime} onChange={startTime => setEditing({ ...editing, slot: { ...editing.slot, startTime } })} /></label>
          <label className="space-y-1 text-sm text-text-secondary"><span>Kết thúc</span><ClockSelect ariaLabel="Kết thúc giờ rảnh" value={editing.slot.endTime} onChange={endTime => setEditing({ ...editing, slot: { ...editing.slot, endTime } })} /></label>
        </div>
      </div>}
    </ConsoleDialog>
  </div>
}
