import { useRef, useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import { ApiError } from '../../../lib/api'
import { getErrorMessage } from '../../../lib/errors'
import type { CourseContentDraft } from '../../../services/courseContentImportService'
import type { VideoFiles } from './course-content-draft'
import CourseContentField from './course-content-field'
import { appendCourseContent, type VideoUploadProgress } from './course-save-steps'
import { unknownMutation } from './crud-errors'

export default function CourseContentImportDialog({
  courseId,
  previewTab,
  onClose,
  onRefresh,
}: {
  courseId: string
  previewTab: 'chapters' | 'outcomes'
  onClose: () => void
  onRefresh: () => void
}) {
  const [draft, setDraft] = useState<CourseContentDraft | null>(null)
  const [files, setFiles] = useState<VideoFiles>(() => new Map())
  const [reading, setReading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<{ fileName: string; progress: VideoUploadProgress } | null>(null)
  const [error, setError] = useState<{ message: string; fields: string[] } | null>(null)
  const [uncertain, setUncertain] = useState(false)
  const uploaded = useRef(new Map<File, string>())

  const canImport = draft && !draft.errors.length && (draft.outcomes.length > 0 || draft.chapters.length > 0)
  const busy = reading || saving

  function close() {
    onClose()
    if (uncertain) onRefresh()
  }

  async function save() {
    if (!canImport || busy || uncertain) return
    setSaving(true)
    setError(null)
    let appending = false
    try {
      await appendCourseContent(courseId, {
        draft,
        files,
        uploaded: uploaded.current,
        onStep: (step, fileName, progress) => {
          appending = step === 'content'
          setUploading(fileName && progress ? { fileName, progress } : null)
        },
      })
    } catch (err) {
      setError({
        message: err instanceof ApiError ? err.message : getErrorMessage(err),
        fields: err instanceof ApiError ? Object.values(err.errors ?? {}) : [],
      })
      setUncertain(appending && unknownMutation(err))
      return
    } finally {
      setSaving(false)
      setUploading(null)
    }
    onClose()
    onRefresh()
  }

  return (
    <ConsoleDialog
      open
      title="Nhập từ Excel"
      maxWidth={840}
      dismissable={!busy}
      onClose={close}
      onSubmit={() => void save()}
      footer={
        <>
          <Button appearance="outline" disabled={busy} onClick={close}>
            {uncertain ? 'Đóng và tải lại' : 'Hủy'}
          </Button>
          <Button type="submit" disabled={busy || uncertain || !canImport}>
            {saving ? 'Đang nhập…' : 'Xác nhận nhập'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (
          <Notice tone="danger">
            <div role="alert">
              <p>{error.message}</p>
              {error.fields.length > 0 && (
                <ul className="list-disc pl-5">
                  {error.fields.map((field, index) => <li key={index}>{field}</li>)}
                </ul>
              )}
            </div>
          </Notice>
        )}
        <CourseContentField
          draft={draft}
          files={files}
          onDraftChange={setDraft}
          onFilesChange={setFiles}
          reading={reading}
          onReadingChange={setReading}
          disabled={saving || uncertain}
          appending
          previewTab={previewTab}
          uploading={uploading}
        />
      </div>
    </ConsoleDialog>
  )
}
