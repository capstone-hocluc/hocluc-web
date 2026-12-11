import { useState, type FormEvent } from 'react'
import ConsoleDialog from '../console/dialog'
import ClockSelect from '../console/schedule/clock-select'
import { isClock } from '../console/schedule/clock-options'
import DateField from '../console/date-field'
import Field, { fieldControlClass } from '../console/form-field'
import Notice from '../console/notice'
import Button from '../console/button'
import type { ConsoleLiveClass } from '../../services/liveClassService'
import type { LiveClassRules } from '../../services/liveBookingService'
import type { UpdateTeacherLiveSessionRequest } from '../../services/liveQuotaService'
import { dateKeyOfInstant, formatClockFromInstant } from '../../lib/liveScheduleFormat'
import { localDateTimeToInstant } from '../../lib/scheduling'

interface Props {
  liveClass: ConsoleLiveClass
  rules: LiveClassRules
  busy: boolean
  errorMessage: string
  onClose: () => void
  onSubmit: (body: UpdateTeacherLiveSessionRequest) => void
}

export default function TeacherMoveClassDialog({
  liveClass,
  rules,
  busy,
  errorMessage,
  onClose,
  onSubmit,
}: Props) {
  const originalDateKey = dateKeyOfInstant(liveClass.startTime)
  const originalClock = formatClockFromInstant(liveClass.startTime)
  const originalDuration = Math.round((Date.parse(liveClass.endTime) - Date.parse(liveClass.startTime)) / 60_000)
  const [dateKey, setDateKey] = useState(originalDateKey)
  const [startClock, setStartClock] = useState(originalClock)
  const [duration, setDuration] = useState(originalDuration)
  const [localError, setLocalError] = useState('')

  const startChanged = dateKey !== originalDateKey || startClock !== originalClock
  const durationChanged = duration !== originalDuration
  // The backend treats either field as a move: it releases every seat and tells every booked student.
  const changed = startChanged || durationChanged

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!dateKey || !isClock(startClock)) {
      setLocalError('Chọn ngày và nhập giờ bắt đầu hợp lệ theo dạng HH:mm.')
      return
    }
    if (duration < rules.minDurationMinutes || duration > rules.maxDurationMinutes) {
      setLocalError(`Thời lượng từ ${rules.minDurationMinutes} đến ${rules.maxDurationMinutes} phút.`)
      return
    }
    if (!changed) return
    setLocalError('')
    const body: UpdateTeacherLiveSessionRequest = {}
    if (startChanged) {
      const [hour, minute] = startClock.split(':').map(Number)
      body.startTime = localDateTimeToInstant(dateKey, hour, minute)
    }
    if (durationChanged) body.durationMinutes = duration
    onSubmit(body)
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!busy}
      title="Dời buổi"
      maxWidth={480}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" appearance="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy || !changed}>
            {busy ? 'Đang lưu…' : 'Dời buổi'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {(localError || errorMessage) && <Notice tone="danger">{localError || errorMessage}</Notice>}
        <p className="m-0 text-sm font-medium text-text-primary">{liveClass.title}</p>

        <div className="grid gap-3 sm:grid-cols-2">
          <DateField label="Ngày dạy" value={dateKey} onChange={setDateKey} disabled={busy} required />
          <label className="flex flex-col gap-2 text-sm font-medium text-text-primary">
            Giờ bắt đầu
            <ClockSelect ariaLabel="Giờ bắt đầu" value={startClock} onChange={setStartClock} disabled={busy} />
          </label>
        </div>

        <Field label="Thời lượng (phút)" required hint={`${rules.minDurationMinutes} – ${rules.maxDurationMinutes} phút`}>
          <input
            type="number"
            name="duration"
            min={rules.minDurationMinutes}
            max={rules.maxDurationMinutes}
            step={5}
            value={duration}
            disabled={busy}
            onChange={(event) => setDuration(Number(event.target.value))}
            className={fieldControlClass}
            placeholder="Nhập số phút"
          />
        </Field>

        <p className="m-0 text-sm text-text-tertiary">
          {changed
            ? 'Học viên đã giữ chỗ sẽ được trả Star và có thể đặt lại.'
            : 'Buổi học giữ nguyên như đã xếp.'}
        </p>
      </div>
    </ConsoleDialog>
  )
}
