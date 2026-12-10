import { useSyncExternalStore } from 'react'
import { uploadLibraryVideo } from '../../../services/fileService'
import { addLessonVideo } from '../../../services/lessonAdminService'
import { showErrorToast, showSuccessToast } from '../../../lib/toastBus'
import { crudError } from './crud-errors'

/** A video going up for one lesson: its file name and how far it is. */
export interface LessonUpload {
  fileName: string
  percent: number
}

// Uploads live outside React: leaving the course page inside the app does not stop them, and the
// toast still says when each one is done. Only closing or reloading the tab would cut them off.
let uploads = new Map<string, LessonUpload>()
const listeners = new Set<() => void>()

function publish(next: Map<string, LessonUpload>) {
  uploads = next
  listeners.forEach((listener) => listener())
}

function setUpload(lessonId: string, upload: LessonUpload | null) {
  const next = new Map(uploads)
  if (upload) next.set(lessonId, upload)
  else next.delete(lessonId)
  publish(next)
}

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (uploads.size === 0) return
  event.preventDefault()
  event.returnValue = ''
}

if (typeof window !== 'undefined') window.addEventListener('beforeunload', warnBeforeUnload)

/** Uploads a file into the video library and attaches it to the lesson, telling the user when it is done. */
export function uploadLessonVideo(
  lesson: { id: string; title: string },
  file: File,
  onDone?: () => void
) {
  if (uploads.has(lesson.id)) return
  setUpload(lesson.id, { fileName: file.name, percent: 0 })
  void (async () => {
    try {
      const stored = await uploadLibraryVideo(file, (fraction) =>
        setUpload(lesson.id, {
          fileName: file.name,
          percent: Math.min(99, Math.round(fraction * 100)),
        })
      )
      await addLessonVideo(lesson.id, { fileId: stored.fileId })
      showSuccessToast(`Đã tải video lên bài "${lesson.title}".`)
      onDone?.()
    } catch (error) {
      showErrorToast(`Không tải được video cho bài "${lesson.title}": ${crudError(error)}`)
    } finally {
      setUpload(lesson.id, null)
    }
  })()
}

/** The uploads in progress, by lesson id. */
export function useLessonVideoUploads(): ReadonlyMap<string, LessonUpload> {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => uploads
  )
}
