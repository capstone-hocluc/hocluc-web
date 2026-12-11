import { useRef, useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field from '../../console/form-field'
import Notice from '../../console/notice'
import SearchSelectField from '../../console/search-select-field'
import { addLessonVideo } from '../../../services/lessonAdminService'
import type { VideoLibraryItem } from '../../../services/videoLibraryService'
import { crudError } from '../crud/crud-errors'
import {
  loadChapterOptions,
  loadCourseOptions,
  loadVideoLessonOptions,
} from './lesson-target-options'

/** Attaches one library video to a video lesson picked as course, chapter, lesson, each searchable. */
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
  const used = new Set((video.usages ?? []).map((usage) => usage.lessonId))
  const lessonTitles = useRef(new Map<string, string>())

  async function attach() {
    if (!lessonId || busy || used.has(lessonId)) return
    setBusy(true)
    setError('')
    try {
      await addLessonVideo(lessonId, { fileId: video.fileId })
      onAttached(lessonTitles.current.get(lessonId) ?? '')
    } catch (err) {
      setError(crudError(err))
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      title="Thêm vào bài"
      onClose={onClose}
      maxWidth={560}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button onClick={() => void attach()} disabled={busy || !lessonId || used.has(lessonId)}>
            {busy ? 'Đang thêm...' : 'Thêm vào bài'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm font-medium break-words text-text-primary">
          {video.title || video.fileName}
        </p>
        {error && (
          <Notice tone="danger">
            <span role="alert">{error}</span>
          </Notice>
        )}
        <Field label="Khóa học">
          <SearchSelectField
            ariaLabel="Khóa học"
            placeholder="Chọn khóa học"
            searchPlaceholder="Tìm khóa học"
            value={courseId}
            disabled={busy}
            loadPage={loadCourseOptions}
            onChange={(value) => {
              setCourseId(value)
              setChapterId('')
              setLessonId('')
            }}
          />
        </Field>
        <Field label="Chương">
          <SearchSelectField
            key={courseId}
            ariaLabel="Chương"
            placeholder="Chọn chương"
            searchPlaceholder="Tìm chương"
            value={chapterId}
            disabled={busy || !courseId}
            loadPage={(term) => loadChapterOptions(courseId, term)}
            onChange={(value) => {
              setChapterId(value)
              setLessonId('')
            }}
          />
        </Field>
        <Field label="Bài học video">
          <SearchSelectField
            key={chapterId}
            ariaLabel="Bài học video"
            placeholder="Chọn bài"
            searchPlaceholder="Tìm bài"
            value={lessonId}
            disabled={busy || !chapterId}
            loadPage={async (term) => {
              const page = await loadVideoLessonOptions(chapterId, term, used)
              page.options.forEach((option) =>
                lessonTitles.current.set(option.id, option.selectedLabel ?? option.label)
              )
              return page
            }}
            onChange={setLessonId}
          />
        </Field>
      </div>
    </ConsoleDialog>
  )
}
