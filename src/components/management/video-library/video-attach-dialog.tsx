import { useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field from '../../console/form-field'
import Notice from '../../console/notice'
import SelectField from '../../console/select-field'
import { addLessonVideo } from '../../../services/lessonAdminService'
import type { VideoLibraryItem } from '../../../services/videoLibraryService'
import { crudError } from '../crud/crud-errors'
import { useLessonTarget } from './use-lesson-target'

/** Attaches one library video to a video lesson picked as course, chapter, lesson. */
export default function VideoAttachDialog({
  video,
  onClose,
  onAttached,
}: {
  video: VideoLibraryItem
  onClose: () => void
  onAttached: (lessonTitle: string) => void
}) {
  const [courseId, setCourseId] = useState('')
  const [chapterId, setChapterId] = useState('')
  const [lessonId, setLessonId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const target = useLessonTarget(courseId, chapterId)
  const used = new Set((video.usages ?? []).map((usage) => usage.lessonId))
  const lessonOptions = target.lessons.map((lesson) => ({
    id: lesson.id,
    label: used.has(lesson.id) ? `${lesson.title} (đã gắn)` : lesson.title,
  }))
  const lesson = target.lessons.find((item) => item.id === lessonId)

  async function attach() {
    if (!lesson || busy) return
    setBusy(true)
    setError('')
    try {
      await addLessonVideo(lesson.id, { fileId: video.fileId })
      onAttached(lesson.title)
    } catch (err) {
      setError(crudError(err))
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      title="Gắn vào bài"
      onClose={onClose}
      maxWidth={560}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button onClick={() => void attach()} disabled={busy || !lesson || used.has(lessonId)}>
            {busy ? 'Đang gắn...' : 'Gắn vào bài'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm font-medium break-words text-text-primary">
          {video.title || video.fileName}
        </p>
        {(error || target.error) && (
          <Notice tone="danger">
            <span role="alert">{error || target.error}</span>
          </Notice>
        )}
        <Field label="Khóa học">
          <SelectField
            ariaLabel="Khóa học"
            placeholder={
              target.loading && target.courses.length === 0 ? 'Đang tải...' : 'Chọn khóa học'
            }
            options={target.courses}
            value={courseId}
            disabled={busy}
            onChange={(value) => {
              setCourseId(value)
              setChapterId('')
              setLessonId('')
            }}
          />
        </Field>
        <Field label="Chương">
          <SelectField
            ariaLabel="Chương"
            placeholder="Chọn chương"
            options={target.chapters}
            value={chapterId}
            disabled={busy || !courseId}
            onChange={(value) => {
              setChapterId(value)
              setLessonId('')
            }}
          />
        </Field>
        <Field label="Bài học video">
          <SelectField
            ariaLabel="Bài học video"
            placeholder={
              chapterId && !target.loading && lessonOptions.length === 0
                ? 'Chương này chưa có bài video'
                : 'Chọn bài'
            }
            options={lessonOptions}
            value={lessonId}
            disabled={busy || !chapterId || lessonOptions.length === 0}
            onChange={setLessonId}
          />
        </Field>
      </div>
    </ConsoleDialog>
  )
}
