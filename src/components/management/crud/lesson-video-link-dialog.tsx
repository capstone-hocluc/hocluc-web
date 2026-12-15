import { useState, type FormEvent } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import { addLessonVideo } from '../../../services/lessonAdminService'
import { crudError } from './crud-errors'

/** Adds an outside video by an absolute http(s) link. */
export default function LessonVideoLinkDialog({
  lessonId,
  onClose,
  onAdded,
}: {
  lessonId: string
  onClose: () => void
  onAdded: () => void
}) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const link = url.trim()
    if (!/^https?:\/\//i.test(link)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setBusy(true)
    setError('')
    try {
      await addLessonVideo(lessonId, { videoUrl: link })
      onAdded()
      onClose()
    } catch (err) {
      setError(crudError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      title="Dán link video"
      onClose={onClose}
      maxWidth={520}
      dismissable={!busy}
      onSubmit={(event) => void submit(event)}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Đang thêm...' : 'Thêm link'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (
          <Notice tone="danger">
            <span role="alert">{error}</span>
          </Notice>
        )}
        <Field label="Link video">
          <input
            type="url"
            required
            maxLength={2000}
            value={url}
            onChange={(event) => {
              setUrl(event.target.value)
              setInvalid(false)
            }}
            placeholder="https://…"
            className={fieldControlClass}
            aria-invalid={invalid}
          />
        </Field>
        {invalid && (
          <p role="alert" className="text-sm text-danger">
            Chỉ nhận link http:// hoặc https://.
          </p>
        )}
      </div>
    </ConsoleDialog>
  )
}
