import Button from '../../console/button'
import { formatDate } from '../crud/crud-format'
import type { VideoLibraryItem } from '../../../services/videoLibraryService'
import { formatFileSize, formatVideoDuration } from './video-library-format'
import VideoThumb from './video-thumb'

interface Props {
  video: VideoLibraryItem
  readOnly: boolean
  busy: boolean
  onPreview: (video: VideoLibraryItem) => void
  onUsage: (video: VideoLibraryItem) => void
  onDelete: (video: VideoLibraryItem) => void
}

/** One library video: picture, name, one line of facts and its actions. */
export default function VideoLibraryRow({
  video,
  readOnly,
  busy,
  onPreview,
  onUsage,
  onDelete,
}: Props) {
  const used = video.usageCount > 0
  return (
    <li className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 border-b border-card-border px-5 py-3 last:border-b-0 sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
      <VideoThumb className="w-20 sm:w-28" />
      <div className="flex min-w-0 flex-col gap-1">
        <span className="font-semibold break-words text-text-primary">{video.fileName}</span>
        <span className="text-sm text-text-tertiary">
          <b className="font-semibold text-text-primary tabular-nums">
            {formatVideoDuration(video.durationSeconds)}
          </b>
          {' · '}
          {formatFileSize(video.fileSize)}
          {video.uploadedByName && ` · ${video.uploadedByName}`}
          {' · '}
          {formatDate(video.createdAt)}
          {' · '}
          {used ? (
            <b className="font-semibold text-text-primary">dùng ở {video.usageCount} bài</b>
          ) : (
            'chưa dùng'
          )}
        </span>
      </div>
      <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-1 sm:justify-end">
        <Button size="sm" appearance="outline" disabled={busy} onClick={() => onPreview(video)}>
          Xem trước
        </Button>
        <Button size="sm" appearance="outline" disabled={busy} onClick={() => onUsage(video)}>
          Nơi dùng
        </Button>
        {!readOnly && (
          <Button
            size="sm"
            appearance="outline"
            variant="danger"
            disabled={busy || used}
            title={used ? 'Đang dùng ở bài học, gỡ khỏi bài trước' : undefined}
            onClick={() => onDelete(video)}
          >
            Xóa
          </Button>
        )}
      </div>
    </li>
  )
}
