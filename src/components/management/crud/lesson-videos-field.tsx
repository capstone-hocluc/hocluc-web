import { useRef, useState } from 'react'
import Button from '../../console/button'
import Notice from '../../console/notice'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { Progress } from '../../tailgrids/core/progress'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { cn } from '../../../lib/cn'
import { VIDEO_UPLOAD_TYPES, uploadLibraryVideo } from '../../../services/fileService'
import {
  addLessonVideo,
  deleteLessonVideo,
  getLessonVideos,
  orderLessonVideos,
  type LessonVideoAdmin,
} from '../../../services/lessonAdminService'
import { crudError } from './crud-errors'
import DragHandle from './drag-handle'
import { arrayMove, useDragReorder } from './use-drag-reorder'
import { moved } from './course-content-draft'
import { formatVideoDuration } from '../video-library/video-library-format'
import VideoThumb from '../video-library/video-thumb'
import LessonVideoLabelFlow from './lesson-video-label-flow'
import LessonVideoPickerDialog from './lesson-video-picker-dialog'
import LessonVideoLinkDialog from './lesson-video-link-dialog'

/** The lesson's videos: drag to reorder, remove, and add from the library, by upload or by link. */
export default function LessonVideosField({ lessonId, categoryId, canLabel, onLabelled }: {
  lessonId: string
  categoryId: string | null
  canLabel: boolean
  onLabelled?: () => void
}) {
  const resource = useScheduleResource(`lesson-videos:${lessonId}`, () => getLessonVideos(lessonId))
  const [videos, setVideos] = useState<LessonVideoAdmin[]>([])
  // The list follows the server copy; a local edit stays until the server answers with a new one.
  const [synced, setSynced] = useState('')
  const signature = (resource.data ?? []).map((video) => `${video.id}:${video.sequence}`).join('|')
  if (resource.data && signature !== synced) {
    setSynced(signature)
    setVideos([...resource.data].sort((a, b) => a.sequence - b.sequence))
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [picker, setPicker] = useState(false)
  const [link, setLink] = useState(false)
  const [labelling, setLabelling] = useState<string | null>(null)
  const [uploading, setUploading] = useState<{ name: string; percent: number } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const occupied = busy || uploading !== null

  async function persistOrder(next: LessonVideoAdmin[]) {
    if (occupied) return
    setVideos(next)
    setBusy(true)
    setError('')
    try {
      setVideos(
        await orderLessonVideos(
          lessonId,
          next.map((video) => video.id)
        )
      )
    } catch (err) {
      setError(crudError(err))
      setSynced('')
      resource.reload()
    } finally {
      setBusy(false)
    }
  }

  const drag = useDragReorder(
    (from, to) => {
      const ids = arrayMove(
        videos.map((video) => video.id),
        from,
        to
      )
      void persistOrder(ids.map((id) => videos.find((video) => video.id === id)!))
    },
    (id, direction) => {
      const index = videos.findIndex((video) => video.id === id)
      if (index >= 0) void persistOrder(moved(videos, index, direction))
    }
  )

  async function remove(video: LessonVideoAdmin) {
    if (occupied) return
    setBusy(true)
    setError('')
    try {
      await deleteLessonVideo(lessonId, video.id)
      setVideos((old) => old.filter((item) => item.id !== video.id))
    } catch (err) {
      setError(crudError(err))
      setSynced('')
      resource.reload()
    } finally {
      setBusy(false)
    }
  }

  async function upload(file: File) {
    setError('')
    setUploading({ name: file.name, percent: 0 })
    try {
      const stored = await uploadLibraryVideo(file, (fraction) =>
        setUploading({ name: file.name, percent: Math.round(fraction * 100) })
      )
      const added = await addLessonVideo(lessonId, { fileId: stored.fileId })
      setVideos((old) => [...old, added])
    } catch (err) {
      setError(crudError(err))
    } finally {
      setUploading(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <Notice tone="danger">
          <span role="alert">{error}</span>
        </Notice>
      )}
      <ScheduleResourceState
        skeleton="list"
        status={resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
      >
        {videos.length === 0 && !uploading ? (
          <p className="text-sm text-text-tertiary">Bài chưa có video.</p>
        ) : (
          <ul className="flex list-none flex-col divide-y divide-card-border">
            {videos.map((video, index) => (
              <li
                key={video.id}
                {...drag.rowProps(video.id)}
                className={cn(
                  drag.rowProps(video.id).className,
                  'flex items-center gap-3 py-2 first:pt-0 last:pb-0'
                )}
              >
                <DragHandle {...drag.handleProps(video.id, `video ${video.title}`, occupied)} />
                <VideoThumb fileId={video.fileId ?? undefined} className="w-20" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-text-primary">
                    {index + 1}. {video.title || video.fileName || `Video ${index + 1}`}
                  </span>
                  <span className="truncate text-sm text-text-tertiary">
                    {formatVideoDuration(video.durationSeconds)}
                    {video.fileId ? ' · từ thư viện' : ' · link ngoài'}
                  </span>
                </div>
                {canLabel && (
                  <Button
                    size="sm"
                    appearance="outline"
                    aria-label={`Gắn micro skill cho video ${video.title}`}
                    disabled={occupied}
                    onClick={() => setLabelling(video.id)}
                  >
                    Gắn micro skill
                  </Button>
                )}
                <Button
                  size="sm"
                  appearance="ghost"
                  variant="danger"
                  disabled={occupied}
                  onClick={() => void remove(video)}
                >
                  Gỡ
                </Button>
              </li>
            ))}
          </ul>
        )}
        {uploading && (
          <div className="flex flex-col gap-1.5 py-2" role="status">
            <span className="truncate text-sm font-medium text-text-primary">{uploading.name}</span>
            <span className="text-sm text-text-tertiary">Đang tải lên · {uploading.percent}%</span>
            <Progress progress={uploading.percent} className="max-w-none" />
          </div>
        )}
      </ScheduleResourceState>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={occupied} onClick={() => setPicker(true)}>
          Chọn từ thư viện
        </Button>
        <Button
          size="sm"
          appearance="outline"
          disabled={occupied}
          onClick={() => fileInput.current?.click()}
        >
          Tải video mới
        </Button>
        <Button size="sm" appearance="outline" disabled={occupied} onClick={() => setLink(true)}>
          Dán link
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept={VIDEO_UPLOAD_TYPES.join(',')}
          aria-label="Chọn video tải lên"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void upload(file)
          }}
        />
      </div>
      <p className="text-sm text-text-tertiary">
        Gỡ khỏi bài chỉ bỏ liên kết, video vẫn ở trong thư viện.
      </p>
      {labelling && (
        <LessonVideoLabelFlow
          lessonId={lessonId}
          videoId={labelling}
          categoryId={categoryId}
          onClose={() => {
            setLabelling(null)
            onLabelled?.()
          }}
        />
      )}
      {picker && (
        <LessonVideoPickerDialog
          lessonId={lessonId}
          attachedFileIds={videos.map((video) => video.fileId).filter((id): id is string => !!id)}
          onClose={() => setPicker(false)}
          onAdded={resource.reload}
        />
      )}
      {link && (
        <LessonVideoLinkDialog
          lessonId={lessonId}
          onClose={() => setLink(false)}
          onAdded={resource.reload}
        />
      )}
    </div>
  )
}
