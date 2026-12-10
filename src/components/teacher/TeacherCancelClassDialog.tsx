import { useState, type FormEvent } from 'react'
import ConsoleDialog from '../console/dialog'
import Field, { textareaControlClass } from '../console/form-field'
import Notice from '../console/notice'
import Button from '../console/button'
import type { ConsoleLiveClass } from '../../services/liveClassService'
import { dateKeyOfInstant, formatDdMmYyyy, formatTimeRangeFromInstants } from '../../lib/liveScheduleFormat'

interface Props {
  liveClass: ConsoleLiveClass
  /** True when the lead time has passed: the cancel counts as an absence. */
  late: boolean
  makeupDays: number
  busy: boolean
  errorMessage: string
  onClose: () => void
  onSubmit: (reason: string) => void
}

export default function TeacherCancelClassDialog({
  liveClass,
  late,
  makeupDays,
  busy,
  errorMessage,
  onClose,
  onSubmit,
}: Props) {
  const [reason, setReason] = useState('')
  const dateKey = dateKeyOfInstant(liveClass.startTime)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit(reason.trim())
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!busy}
      title="Hủy buổi"
      maxWidth={480}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" appearance="outline" disabled={busy} onClick={onClose}>
            Giữ lại
          </Button>
          <Button type="submit" variant="danger" disabled={busy}>
            {busy ? 'Đang hủy…' : 'Hủy buổi'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {errorMessage && <Notice tone="danger">{errorMessage}</Notice>}
        {late && (
          <Notice tone="warning">
            Hủy lúc này tính là vắng mặt và bạn phải đặt buổi bù trong {makeupDays} ngày.
          </Notice>
        )}

        <p className="m-0 text-sm text-text-primary">
          <span className="font-medium">{liveClass.title}</span>
          <span className="mt-1 block text-text-tertiary">
            {formatDdMmYyyy(dateKey)} · {formatTimeRangeFromInstants(liveClass.startTime, liveClass.endTime)}
          </span>
        </p>

        <Field label="Lý do">
          <textarea
            name="reason"
            rows={3}
            value={reason}
            maxLength={500}
            disabled={busy}
            onChange={(event) => setReason(event.target.value)}
            className={textareaControlClass}
            placeholder="Nhập lý do"
          />
        </Field>
      </div>
    </ConsoleDialog>
  )
}
