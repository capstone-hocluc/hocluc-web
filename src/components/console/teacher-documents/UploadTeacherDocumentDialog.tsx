import { useState, type FormEvent } from 'react'
import Button from '../button'
import ConsoleDialog from '../dialog'
import FileField from '../file-field'
import Field, { fieldControlClass } from '../form-field'
import Notice from '../notice'
import SelectField from '../select-field'
import { getErrorMessage } from '../../../lib/errors'
import {
  TEACHER_DOCUMENT_ACCEPT,
  TEACHER_DOCUMENT_MIN_YEAR,
  validateTeacherDocumentUpload,
} from '../../../lib/teacher-documents'
import {
  uploadMyTeacherDocument,
  type TeacherDocumentType,
} from '../../../services/teacherDocumentService'

interface UploadTeacherDocumentDialogProps {
  types: TeacherDocumentType[]
  defaultTypeId?: string
  currentCount: number
  onClose: () => void
  onUploaded: () => Promise<void> | void
}

export default function UploadTeacherDocumentDialog({
  types,
  defaultTypeId,
  currentCount,
  onClose,
  onUploaded,
}: UploadTeacherDocumentDialogProps) {
  const sortedTypes = [...types].sort((a, b) => a.displayOrder - b.displayOrder)
  const [typeId, setTypeId] = useState(() => defaultTypeId || sortedTypes[0]?.id || '')
  const [title, setTitle] = useState('')
  const [issuer, setIssuer] = useState('')
  const [issuedYear, setIssuedYear] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const currentYear = new Date().getFullYear()

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const clientError = validateTeacherDocumentUpload({
      typeId,
      title,
      issuer,
      issuedYear,
      file,
      currentCount,
    })
    if (clientError) {
      setError(clientError)
      return
    }
    if (!file) return

    setBusy(true)
    setError('')
    try {
      const yearText = issuedYear.trim()
      await uploadMyTeacherDocument({
        file,
        typeId,
        title: title.trim(),
        issuer: issuer.trim() || undefined,
        issuedYear: yearText ? Number(yearText) : null,
      })
      await onUploaded()
      onClose()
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
      title="Tải giấy tờ lên"
      maxWidth={560}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Đang tải lên...' : 'Tải lên'}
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

        <Field label="Loại giấy tờ" required>
          <SelectField
            ariaLabel="Loại giấy tờ"
            value={typeId}
            onChange={setTypeId}
            disabled={busy}
            placeholder="Chọn loại giấy tờ"
            options={sortedTypes.map((type) => ({
              id: type.id,
              label: type.required ? `${type.name} (Bắt buộc)` : type.name,
            }))}
          />
        </Field>

        <Field label="Tên giấy tờ" required>
          <input
            name="title"
            type="text"
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={fieldControlClass}
            placeholder="Ví dụ: Bằng Cử nhân Sư phạm Toán"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nơi cấp">
            <input
              name="issuer"
              type="text"
              maxLength={200}
              value={issuer}
              onChange={(event) => setIssuer(event.target.value)}
              className={fieldControlClass}
              placeholder="Ví dụ: ĐH Sư phạm TP.HCM"
            />
          </Field>

          <Field label="Năm cấp">
            <input
              name="issuedYear"
              type="number"
              min={TEACHER_DOCUMENT_MIN_YEAR}
              max={currentYear}
              value={issuedYear}
              onChange={(event) => setIssuedYear(event.target.value)}
              className={fieldControlClass}
              placeholder={`Ví dụ: ${currentYear}`}
            />
          </Field>
        </div>

        <Field label="Tệp đính kèm" required hint="PDF, PNG, JPG, JPEG hoặc WEBP, tối đa 10 MB.">
          <FileField
            value={file}
            onChange={setFile}
            accept={TEACHER_DOCUMENT_ACCEPT}
            ariaLabel="Chọn tệp giấy tờ"
            placeholder="Chọn hoặc kéo tệp vào đây"
            disabled={busy}
          />
        </Field>
      </fieldset>
    </ConsoleDialog>
  )
}
