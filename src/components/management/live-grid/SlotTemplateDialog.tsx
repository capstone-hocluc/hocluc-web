import { useState } from 'react'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { WEEKDAYS_ORDERED } from '../../../lib/liveScheduleFormat'
import { getLiveClassRules } from '../../../services/liveBookingService'
import type { SlotInput, SlotTemplate } from '../../../services/liveWeekService'
import { Skeleton } from '../../tailgrids/core/skeleton'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import SelectField from '../../console/select-field'

interface Props {
  slot: SlotTemplate | null
  busy: boolean
  error: string
  onClose: () => void
  onSave: (body: SlotInput) => void
}

export default function SlotTemplateDialog({ slot, busy, error, onClose, onSave }: Props) {
  const rules = useScheduleResource('live-slot-rules', getLiveClassRules)
  const [day, setDay] = useState(String(slot?.dayOfWeek ?? 1))
  const [startTime, setStartTime] = useState(slot?.startTime.slice(0, 5) ?? '19:00')
  const [duration, setDuration] = useState(slot ? String(slot.durationMinutes) : null)
  const min = rules.data?.minDurationMinutes
  const max = rules.data?.maxDurationMinutes
  const effectiveDuration =
    duration ?? (min != null && max != null ? String(Math.max(min, Math.min(60, max))) : '')
  return (
    <ConsoleDialog
      open
      title={slot ? 'Sửa ca chuẩn' : 'Thêm ca'}
      dismissable={!busy}
      onClose={onClose}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" form="slot-template-form" disabled={busy || !rules.data}>
            {busy ? 'Đang lưu…' : 'Lưu'}
          </Button>
        </>
      }
    >
      {rules.status === 'loading' ? (
        <div role="status" aria-label="Đang tải quy định thời lượng" className="space-y-4">
          {[0, 1, 2].map((row) => (
            <div key={row} className="space-y-2">
              <Skeleton className="h-5 w-24 rounded-md" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : (
        <ScheduleResourceState
          noticeClassName="border-card-border bg-card-background"
          status={rules.status}
          errorMessage={rules.errorMessage}
          onRetry={rules.reload}
        >
          <form
            id="slot-template-form"
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              onSave({
                dayOfWeek: Number(day),
                startTime,
                durationMinutes: Number(effectiveDuration),
              })
            }}
          >
            {error && (
              <Notice className="border-card-border bg-card-background" tone="danger">
                {error}
              </Notice>
            )}
            <div className="space-y-2 text-sm font-medium text-text-primary">
              <label htmlFor="slot-weekday">Thứ</label>
              <SelectField
                id="slot-weekday"
                ariaLabel="Thứ"
                value={day}
                onChange={setDay}
                disabled={busy}
                options={WEEKDAYS_ORDERED.map((item, index) => ({
                  id: String(index + 1),
                  label: item.label,
                }))}
              />
            </div>
            <Field label="Giờ bắt đầu" required>
              <input
                className={fieldControlClass}
                type="time"
                required
                value={startTime}
                disabled={busy}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </Field>
            <Field label="Thời lượng (phút)" required>
              <input
                className={fieldControlClass}
                type="number"
                required
                min={min}
                max={max}
                step={1}
                value={effectiveDuration}
                disabled={busy}
                onChange={(event) => setDuration(event.target.value)}
                placeholder="Nhập số phút"
              />
            </Field>
          </form>
        </ScheduleResourceState>
      )}
    </ConsoleDialog>
  )
}
