import { useState, type FormEvent } from 'react'
import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import { Checkbox } from '../../tailgrids/core/checkbox'
import SelectField from '../../console/select-field'
import {
  saveCourseTrack,
  trackRoundLabel,
  type CourseTrack,
} from '../../../services/courseTrackService'
import { crudError, unknownMutation } from './crud-errors'

interface Props {
  track: CourseTrack | null
  onClose: () => void
  onSaved: () => void
}

const ROUND_OPTIONS = [
  { id: 'ANY', label: trackRoundLabel(null) },
  { id: '1', label: trackRoundLabel(1) },
  { id: '2', label: trackRoundLabel(2) },
]

export default function CourseTrackEditorDialog({ track, onClose, onSaved }: Props) {
  const [name, setName] = useState(track?.name ?? '')
  const [round, setRound] = useState(track?.roundNo == null ? 'ANY' : String(track.roundNo))
  const [active, setActive] = useState(track?.active ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const inUse = (track?.courseCount ?? 0) > 0
  const ready = !!name.trim()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uncertain || !ready) return
    setBusy(true)
    setError('')
    try {
      await saveCourseTrack(track?.id ?? null, {
        name: name.trim(),
        roundNo: round === 'ANY' ? null : Number(round),
        active,
        expectedUpdatedAt: track?.updatedAt,
      })
      onSaved()
    } catch (err) {
      setError(crudError(err))
      setUncertain(unknownMutation(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      title={track ? 'Sửa hướng lộ trình' : 'Thêm hướng lộ trình'}
      onClose={onClose}
      onSubmit={(event) => void submit(event)}
      maxWidth={480}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            {uncertain ? 'Đóng và kiểm tra' : 'Hủy'}
          </Button>
          <Button type="submit" disabled={busy || uncertain || !ready}>
            {busy ? 'Đang lưu...' : 'Lưu hướng lộ trình'}
          </Button>
        </>
      }
    >
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-5">
        {error && (
          <Notice tone="danger">
            <span role="alert">{error}</span>
          </Notice>
        )}
        {uncertain && (
          <Notice tone="warning">
            Chưa rõ kết quả lưu. Đóng form và tải lại trước khi thử tiếp.
          </Notice>
        )}
        <Field label="Tên hướng" required hint="Ví dụ: Dài hạn, Tiêu chuẩn, Nước rút đợt 2.">
          <input
            name="name"
            required
            maxLength={100}
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={fieldControlClass}
            placeholder="Ví dụ: Tiêu chuẩn"
          />
        </Field>
        <Field
          label="Ôn cho đợt thi"
          hint={
            inUse
              ? 'Đang có lộ trình dùng nên không đổi được.'
              : 'Lộ trình của hướng này chỉ chọn được đợt thi khớp.'
          }
        >
          <SelectField
            ariaLabel="Ôn cho đợt thi"
            value={round}
            onChange={setRound}
            disabled={busy || inUse}
            options={ROUND_OPTIONS}
          />
        </Field>
        <Checkbox isSelected={active} onChange={setActive} isDisabled={busy}>
          Đang dùng
        </Checkbox>
        {!active && (
          <p className="text-sm text-text-secondary">
            Lộ trình đã có hướng này vẫn giữ nó; lộ trình mới không chọn được.
          </p>
        )}
      </fieldset>
    </ConsoleDialog>
  )
}
