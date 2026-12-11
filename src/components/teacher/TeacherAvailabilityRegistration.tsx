import { useState } from 'react'
import Button from '../console/button'
import Notice from '../console/notice'
import SelectField from '../console/select-field'
import DateField from '../console/date-field'
import Status from '../console/status'
import ClockSelect from '../console/schedule/clock-select'
import { isClock } from '../console/schedule/clock-options'
import AvailabilityCalendar from '../console/schedule/availability-calendar'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import { Checkbox } from '../tailgrids/core/checkbox'
import { Trash2 } from '../console/icons'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import { addLocalDays, localToday } from '../../lib/scheduling'
import { dayOfWeekFromDateKey, formatClockAndDayMonth, formatDdMmYyyy, WEEKDAYS_ORDERED } from '../../lib/liveScheduleFormat'
import { getErrorMessage } from '../../lib/errors'
import { getMyAvailabilityRounds, submitAvailabilityRegistration, type MyRegistration, type RegisteredSlot } from '../../services/availabilityRegistrationService'

export default function TeacherAvailabilityRegistration() {
  const resource = useScheduleResource('my-availability-rounds', getMyAvailabilityRounds)
  const [chosen, setChosen] = useState(() => new URLSearchParams(window.location.search).get('availabilityRound') ?? '')
  const registrations = resource.data ?? []
  const current = registrations.find((item) => item.round.id === chosen) ?? registrations.find((item) => item.round.status === 'OPEN') ?? registrations[0]
  return (
    <section aria-label="Đăng ký lịch rảnh của tôi" className="space-y-4 rounded-xl border border-card-border bg-card-background p-4">
      <header className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold text-text-primary">Đăng ký lịch rảnh</h2><Button appearance="outline" size="sm" onClick={resource.reload}>Làm mới</Button></header>
      <ScheduleResourceState status={resource.status} errorMessage={resource.errorMessage} onRetry={resource.reload} empty={registrations.length === 0} emptyMessage="Chưa có đợt đăng ký lịch rảnh dành cho bạn.">
        <SelectField ariaLabel="Đợt đăng ký lịch rảnh của tôi" value={current?.round.id} onChange={setChosen}
          options={registrations.map((item) => ({ id: item.round.id, label: `${formatDdMmYyyy(item.round.startDate)} – ${formatDdMmYyyy(item.round.endDate)} · ${item.round.status === 'OPEN' ? 'Đang mở' : 'Đã kết thúc'}${item.submittedAt ? ' · Đã đăng ký' : ''}` }))} />
        {current && <RegistrationForm key={`${current.round.id}:${current.submittedAt ?? 'new'}`} registration={current} onSaved={resource.reload} />}
      </ScheduleResourceState>
    </section>
  )
}

function RegistrationForm({ registration, onSaved }: { registration: MyRegistration; onSaved: () => void }) {
  const { round } = registration
  const [slots, setSlots] = useState<RegisteredSlot[]>(() => registration.slots.map((slot) => ({ ...slot, startTime: slot.startTime.slice(0, 5), endTime: slot.endTime.slice(0, 5) })))
  const [noAvailability, setNoAvailability] = useState(Boolean(registration.submittedAt) && slots.length === 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [quickDays, setQuickDays] = useState<string[]>(['MONDAY', 'WEDNESDAY', 'FRIDAY'])
  const [quickStart, setQuickStart] = useState('19:00')
  const [quickEnd, setQuickEnd] = useState('22:00')
  const open = round.status === 'OPEN' && Date.parse(round.deadline) > Date.now()
  const disabled = busy || !open
  const firstDate = round.startDate > localToday() ? round.startDate : localToday() <= round.endDate ? localToday() : round.startDate
  const update = (index: number, patch: Partial<RegisteredSlot>) => setSlots((current) => current.map((slot, i) => i === index ? { ...slot, ...patch } : slot))
  const validSlots = slots.filter((slot) => isClock(slot.startTime) && isClock(slot.endTime) && slot.startTime < slot.endTime && slot.date >= round.startDate && slot.date <= round.endDate)
  const addQuick = () => {
    if (!isClock(quickStart) || !isClock(quickEnd) || quickStart >= quickEnd || !quickDays.length) { setError('Chọn ngày và giờ hợp lệ cho phần thêm nhanh.'); return }
    const additions: RegisteredSlot[] = []
    for (let date = firstDate; date <= round.endDate; date = addLocalDays(date, 1)) {
      if (quickDays.includes(dayOfWeekFromDateKey(date)) && !slots.some((slot) => slot.date === date && slot.startTime === quickStart && slot.endTime === quickEnd))
        additions.push({ date, startTime: quickStart, endTime: quickEnd })
    }
    if (slots.length + additions.length > 1000) { setError('Mỗi đợt tối đa 1.000 khung giờ.'); return }
    setSlots([...slots, ...additions].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))); setError('')
  }
  const submit = async () => {
    setError('')
    if (!noAvailability && (!slots.length || validSlots.length !== slots.length)) { setError('Thêm khung giờ rảnh hợp lệ hoặc xác nhận không có giờ rảnh.'); return }
    setBusy(true)
    try {
      await submitAvailabilityRegistration(round.id, { slots: noAvailability ? [] : slots, noAvailability, expectedSubmittedAt: registration.submittedAt })
      onSaved()
    } catch (reason) { setError(getErrorMessage(reason)) } finally { setBusy(false) }
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
      <span>Hạn đăng ký: {formatClockAndDayMonth(round.deadline)} (giờ Việt Nam)</span>
      {registration.submittedAt && <Status tone="success">Đã gửi đăng ký</Status>}
    </div>
    {!open && <Notice tone="info">Đợt đăng ký đã kết thúc. Bạn có thể xem lại các khung giờ đã gửi.</Notice>}
    <p className="text-sm text-text-secondary">Đăng ký giờ có thể dạy; lịch live sẽ do Manager phân công sau. Bạn có thể sửa đăng ký trước hạn.</p>
    {error && <Notice tone="danger">{error}</Notice>}
    <Checkbox isSelected={noAvailability} onChange={setNoAvailability} isDisabled={disabled}>Tôi không có giờ rảnh trong khoảng này</Checkbox>
    {!noAvailability && <>
      {open && <details className="rounded-lg border border-card-border p-3"><summary className="cursor-pointer text-sm font-medium text-text-primary">Thêm nhanh nhiều ngày</summary>
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">{WEEKDAYS_ORDERED.map((day) => <Button key={day.value} size="sm" appearance={quickDays.includes(day.value) ? 'fill' : 'outline'} aria-pressed={quickDays.includes(day.value)} disabled={disabled} onClick={() => setQuickDays((current) => current.includes(day.value) ? current.filter((item) => item !== day.value) : [...current, day.value])}>{day.short}</Button>)}</div>
          <div className="flex flex-wrap items-center gap-2"><div className="w-28"><ClockSelect ariaLabel="Bắt đầu thêm nhanh" value={quickStart} onChange={setQuickStart} disabled={disabled} /></div><span>–</span><div className="w-28"><ClockSelect ariaLabel="Kết thúc thêm nhanh" value={quickEnd} onChange={setQuickEnd} disabled={disabled} /></div><Button appearance="outline" disabled={disabled} onClick={addQuick}>Thêm vào danh sách</Button></div>
          <p className="text-xs text-text-tertiary">Thêm các ngày được chọn trong khoảng đăng ký; bạn có thể sửa từng ngày trước khi gửi.</p>
        </div>
      </details>}
      <div className="max-h-80 space-y-2 overflow-y-auto">
        {slots.map((slot, index) => <div key={index} className="grid grid-cols-[minmax(130px,1fr)_100px_100px_36px] items-end gap-2">
          <DateField label={`Ngày rảnh ${index + 1}`} value={slot.date} min={round.startDate} max={round.endDate} disabled={disabled} onChange={(date) => update(index, { date })} />
          <ClockSelect ariaLabel={`Bắt đầu giờ rảnh ${index + 1}`} value={slot.startTime} onChange={(startTime) => update(index, { startTime })} disabled={disabled} />
          <ClockSelect ariaLabel={`Kết thúc giờ rảnh ${index + 1}`} value={slot.endTime} onChange={(endTime) => update(index, { endTime })} disabled={disabled} />
          <Button size="icon" appearance="outline" aria-label={`Xóa khung giờ ${index + 1}`} disabled={disabled} onClick={() => setSlots((current) => current.filter((_, i) => i !== index))}><Trash2 size={16} /></Button>
        </div>)}
      </div>
      {open && <Button appearance="outline" disabled={disabled || slots.length >= 1000} onClick={() => setSlots((current) => [...current, { date: firstDate, startTime: '19:00', endTime: '22:00' }])}>Thêm khung giờ</Button>}
    </>}
    {open && <div className="flex justify-end"><Button disabled={disabled} onClick={() => void submit()}>{busy ? 'Đang gửi…' : registration.submittedAt ? 'Cập nhật đăng ký' : 'Gửi đăng ký lịch rảnh'}</Button></div>}
    <AvailabilityCalendar startDate={round.startDate} endDate={round.endDate} slots={noAvailability ? [] : validSlots} />
  </div>
}
