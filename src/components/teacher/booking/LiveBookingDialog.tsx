import { useState } from 'react'
import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import ClockSelect from '../../console/schedule/clock-select'
import DateField from '../../console/date-field'
import Field, { fieldControlClass, textareaControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import SelectField from '../../console/select-field'
import Switch from '../../console/switch'
import { dateKeyOfInstant, formatClockFromInstant, formatDdMmYyyy } from '../../../lib/liveScheduleFormat'
import { localDateTimeToInstant } from '../../../lib/scheduling'
import type { LiveClassRules } from '../../../services/liveClassSettingsService'
import type {
  BookingErrorField,
  CreateTeacherLiveSessionRequest,
  TeacherLiveQuota,
  TeacherPendingMakeup,
} from '../../../services/liveQuotaService'
import type { BookingFieldErrors } from '../../../hooks/useLiveSessionBooking'

interface Props {
  rules: LiveClassRules
  quotas: TeacherLiveQuota[]
  makeups: TeacherPendingMakeup[]
  presetMakeupId: string | null
  busy: boolean
  error: string
  /** What the server refused, per field. */
  fieldErrors: BookingFieldErrors
  onClose: () => void
  onSubmit: (body: CreateTeacherLiveSessionRequest) => void
}

function quotaLabel(quota: TeacherLiveQuota) {
  return `${quota.courseTitle} · ${quota.phaseName} · ${quota.subjectName}`
}

function makeupLabel(makeup: TeacherPendingMakeup) {
  const due = makeup.makeupDueAt
    ? ` · hạn ${formatDdMmYyyy(makeup.makeupDueAt.slice(0, 10))}`
    : ''
  return `${makeup.title}${due}`
}

export default function LiveBookingDialog({
  rules,
  quotas,
  makeups,
  presetMakeupId,
  busy,
  error,
  fieldErrors,
  onClose,
  onSubmit,
}: Props) {
  const [quotaId, setQuotaId] = useState(() => quotas[0]?.quotaId ?? '')
  // Round up to the minute so the default clock, which only shows minutes,
  // never lands before the earliest bookable instant it is derived from.
  const [earliestMs] = useState(() => Math.ceil((Date.now() + rules.bookingLeadDays * 86_400_000) / 60_000) * 60_000)
  // The app's dates are wall-clock in the scheduling timezone, not UTC.
  const earliestIso = new Date(earliestMs).toISOString()
  const earliestDateKey = dateKeyOfInstant(earliestIso)
  const earliestClock = formatClockFromInstant(earliestIso)
  const [dateKey, setDateKey] = useState(earliestDateKey)
  const [startClock, setStartClock] = useState(earliestClock)
  const [duration, setDuration] = useState(60)
  /** What the teacher typed; empty keeps the suggested name for the chosen subject. */
  const [titleDraft, setTitleDraft] = useState('')
  const [description, setDescription] = useState('')
  const [repeat, setRepeat] = useState(false)
  const [repeatWeeks, setRepeatWeeks] = useState(2)
  const [makeupForId, setMakeupForId] = useState(presetMakeupId ?? '')
  const [local, setLocal] = useState<BookingFieldErrors>({})

  const quota = quotas.find((item) => item.quotaId === quotaId)
  const title = titleDraft || (quota ? `Giải đáp ${quota.subjectName}` : '')

  const shown = (field: BookingErrorField) => fieldErrors[field] ?? local[field]

  const submit = () => {
    const problems: BookingFieldErrors = {}
    if (!quotaId) problems.quota = 'Chọn chỉ tiêu để đặt buổi.'
    if (!dateKey || !startClock) problems.start = 'Chọn ngày và giờ bắt đầu.'
    else {
      const [hour, minute] = startClock.split(':').map(Number)
      const instant = localDateTimeToInstant(dateKey, hour, minute)
      if (Date.parse(instant) < earliestMs) {
        problems.start = `Chỉ đặt được từ ${formatDdMmYyyy(earliestDateKey)} ${earliestClock} trở đi.`
      }
    }
    if (!Number.isFinite(duration) || duration < rules.minDurationMinutes || duration > rules.maxDurationMinutes) {
      problems.duration = `Thời lượng từ ${rules.minDurationMinutes} đến ${rules.maxDurationMinutes} phút.`
    }
    if (!title.trim()) problems.form = 'Đặt tên cho buổi học.'
    if (repeat && (repeatWeeks < 1 || repeatWeeks > 12)) problems.form = 'Số tuần lặp lại từ 1 đến 12.'
    setLocal(problems)
    if (Object.keys(problems).length) return

    const [hour, minute] = startClock.split(':').map(Number)
    onSubmit({
      quotaId,
      startTime: localDateTimeToInstant(dateKey, hour, minute),
      durationMinutes: duration,
      title: title.trim(),
      description: description.trim() || null,
      repeatWeeks: repeat ? repeatWeeks : 1,
      makeupForId: repeat ? null : makeupForId || null,
    })
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!busy}
      title="Đăng ký buổi giải đáp"
      maxWidth={600}
      footer={
        <>
          <Button type="button" appearance="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="button" disabled={busy} onClick={submit}>
            {busy ? 'Đang đặt…' : 'Đặt buổi'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {(error || shown('form')) && <Notice tone="danger">{error || shown('form')}</Notice>}

        <div className="flex flex-col gap-2">
          <SelectField
            id="booking-quota"
            ariaLabel="Chỉ tiêu"
            value={quotaId}
            onChange={(value) => {
              setQuotaId(value)
              setLocal((current) => ({ ...current, quota: undefined }))
            }}
            disabled={busy}
            options={quotas.map((item) => ({ id: item.quotaId, label: quotaLabel(item) }))}
          />
          {shown('quota') && <span className="text-sm text-danger">{shown('quota')}</span>}
          {quota && (
            <span className="text-sm text-text-tertiary">
              Phần của bạn: {quota.myWeeklySessions} buổi/tuần · tuần này bạn đã đặt {quota.thisWeek.mine}
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <DateField
            label="Ngày dạy"
            value={dateKey}
            onChange={setDateKey}
            disabled={busy}
            required
            min={earliestDateKey}
          />
          <label className="flex flex-col gap-2 text-sm font-medium text-text-primary">
            Giờ bắt đầu
            <ClockSelect ariaLabel="Giờ bắt đầu" value={startClock} onChange={setStartClock} disabled={busy} />
          </label>
        </div>
        {shown('start') && <span className="-mt-2 text-sm text-danger">{shown('start')}</span>}

        <Field
          label="Thời lượng (phút)"
          required
          hint={`${rules.minDurationMinutes} – ${rules.maxDurationMinutes} phút`}
        >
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
          />
        </Field>
        {shown('duration') && <span className="-mt-2 text-sm text-danger">{shown('duration')}</span>}

        <Field label="Tên buổi" required>
          <input
            type="text"
            name="title"
            value={title}
            maxLength={200}
            disabled={busy}
            onChange={(event) => setTitleDraft(event.target.value)}
            className={fieldControlClass}
          />
        </Field>

        <Field label="Mô tả">
          <textarea
            name="description"
            value={description}
            rows={3}
            disabled={busy}
            onChange={(event) => setDescription(event.target.value)}
            className={textareaControlClass}
          />
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-card-border px-4 py-3">
          <span className="text-sm font-medium text-text-primary">Lặp lại hằng tuần</span>
          <Switch
            aria-label="Lặp lại hằng tuần"
            checked={repeat}
            disabled={busy}
            onCheckedChange={(next) => {
              setRepeat(next)
              if (next) setMakeupForId('')
            }}
          />
        </div>
        {repeat && (
          <Field label="Số tuần lặp lại">
            <input
              type="number"
              name="repeatWeeks"
              min={1}
              max={12}
              step={1}
              value={repeatWeeks}
              disabled={busy}
              onChange={(event) => setRepeatWeeks(Number(event.target.value))}
              className={fieldControlClass}
            />
          </Field>
        )}

        {!repeat && makeups.length > 0 && (
          <div className="flex flex-col gap-2">
            <SelectField
              ariaLabel="Buổi bù cho"
              value={makeupForId}
              onChange={(value) => {
                setMakeupForId(value)
                setLocal((current) => ({ ...current, makeup: undefined }))
              }}
              disabled={busy}
              options={[
                { id: '', label: 'Không phải buổi bù' },
                ...makeups.map((makeup) => ({ id: makeup.liveClassId, label: makeupLabel(makeup) })),
              ]}
            />
            {shown('makeup') && <span className="text-sm text-danger">{shown('makeup')}</span>}
          </div>
        )}
      </div>
    </ConsoleDialog>
  )
}
