import { useState, type FormEvent } from 'react'
import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import { Checkbox } from '../../tailgrids/core/checkbox'
import SelectField from '../../console/select-field'
import type { CourseType } from '../../../services/courseAdminService'
import { saveCourseLabel, type CourseLabel } from '../../../services/courseLabelService'
import { COURSE_TYPE_LABELS } from './course-labels'
import { crudError, unknownMutation } from './crud-errors'

interface Props {
  label: CourseLabel | null
  onClose: () => void
  onSaved: () => void
}

export default function CourseLabelEditorDialog({ label, onClose, onSaved }: Props) {
  const [name, setName] = useState(label?.name ?? '')
  const [courseType, setCourseType] = useState<CourseType | ''>(label?.courseType ?? '')
  const [active, setActive] = useState(label?.active ?? true)
  const ready = !!name.trim() && !!courseType
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [uncertain, setUncertain] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uncertain || !ready) return
    setBusy(true)
    setError('')
    try {
      await saveCourseLabel(label?.id ?? null, {
        name: name.trim(),
        courseType: courseType || undefined,
        active,
        expectedUpdatedAt: label?.updatedAt,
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
      title={label ? 'Sửa loại khóa' : 'Thêm loại khóa'}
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
            {busy ? 'Đang lưu...' : 'Lưu loại khóa'}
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
        {uncertain && <Notice tone="warning">Chưa rõ kết quả lưu. Đóng form và tải lại trước khi thử tiếp.</Notice>}
        <Field label="Tên loại khóa" required hint="Ví dụ: Thi thử, Luyện đề, Chiến lược.">
          <input
            name="name"
            required
            maxLength={100}
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={fieldControlClass}
            placeholder="Ví dụ: Thi thử"
          />
        </Field>
        <Field
          label="Cách bán"
          required
          hint={label ? 'Không đổi được sau khi tạo.' : 'Quyết định form tạo khóa và cách học viên học.'}
        >
          <SelectField
            ariaLabel="Cách bán"
            value={courseType}
            onChange={(value) => setCourseType(value as CourseType)}
            disabled={busy || !!label}
            placeholder="Chọn cách bán"
            options={[
              { id: 'MAIN', label: `${COURSE_TYPE_LABELS.MAIN} · có ngày khai giảng và đợt thi` },
              { id: 'SECTION', label: `${COURSE_TYPE_LABELS.SECTION} · mua là học, không theo lịch` },
            ]}
          />
        </Field>
        <Checkbox isSelected={active} onChange={setActive} isDisabled={busy}>
          Đang dùng
        </Checkbox>
        {!active && (
          <p className="text-sm text-text-secondary">Khóa đã có loại này vẫn giữ nó; khóa mới không chọn được.</p>
        )}
      </fieldset>
    </ConsoleDialog>
  )
}
