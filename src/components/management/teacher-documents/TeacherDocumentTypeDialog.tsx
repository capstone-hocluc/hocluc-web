import { useState, type FormEvent } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field, { fieldControlClass, textareaControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import Switch from '../../console/switch'
import { getErrorMessage } from '../../../lib/errors'
import {
  createAdminTeacherDocumentType,
  updateAdminTeacherDocumentType,
  type TeacherDocumentType,
} from '../../../services/teacherDocumentService'

interface TeacherDocumentTypeDialogProps {
  item: TeacherDocumentType | null
  defaultOrder: number
  onClose: () => void
  onSaved: () => void
}

export default function TeacherDocumentTypeDialog({
  item,
  defaultOrder,
  onClose,
  onSaved,
}: TeacherDocumentTypeDialogProps) {
  const [name, setName] = useState(item?.name ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [required, setRequired] = useState(item?.required ?? true)
  const [active, setActive] = useState(item?.active ?? true)
  const [displayOrder, setDisplayOrder] = useState(String(item?.displayOrder ?? defaultOrder))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Vui lòng nhập tên loại giấy tờ.')
      return
    }
    const orderNumber = Number(displayOrder)
    if (!Number.isInteger(orderNumber) || orderNumber < 0) {
      setError('Thứ tự phải là số nguyên không âm.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const payload = {
        name: trimmedName,
        description: description.trim() || null,
        required,
        active,
        displayOrder: orderNumber,
      }
      if (item) await updateAdminTeacherDocumentType(item.id, payload)
      else await createAdminTeacherDocumentType(payload)
      onSaved()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      onSubmit={(event) => void handleSubmit(event)}
      title={item ? 'Sửa loại giấy tờ' : 'Thêm loại giấy tờ'}
      maxWidth={500}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy || !name.trim()}>
            {busy ? 'Đang lưu...' : 'Lưu'}
          </Button>
        </>
      }
    >
      <fieldset disabled={busy} className="flex flex-col gap-4">
        {error && (
          <Notice tone="danger">
            <span role="alert">{error}</span>
          </Notice>
        )}

        <Field label="Tên loại giấy tờ" required>
          <input
            name="name"
            type="text"
            required
            maxLength={150}
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={fieldControlClass}
            placeholder="Ví dụ: Bằng đại học"
          />
        </Field>

        <Field label="Mô tả">
          <textarea
            name="description"
            rows={3}
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={textareaControlClass}
            placeholder="Ghi chú ngắn cho giáo viên (nếu có)"
          />
        </Field>

        <Field label="Thứ tự">
          <input
            name="displayOrder"
            type="number"
            min={0}
            step={1}
            value={displayOrder}
            onChange={(event) => setDisplayOrder(event.target.value)}
            className={fieldControlClass}
          />
        </Field>

        <div className="flex flex-col gap-3 rounded-xl border border-card-border p-3.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="teacher-doc-type-required" className="text-sm font-medium text-text-primary">
              Bắt buộc
            </label>
            <Switch
              id="teacher-doc-type-required"
              checked={required}
              onCheckedChange={setRequired}
              disabled={busy}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="teacher-doc-type-active" className="text-sm font-medium text-text-primary">
              Đang dùng
            </label>
            <Switch
              id="teacher-doc-type-active"
              checked={active}
              onCheckedChange={setActive}
              disabled={busy}
            />
          </div>
        </div>
      </fieldset>
    </ConsoleDialog>
  )
}
