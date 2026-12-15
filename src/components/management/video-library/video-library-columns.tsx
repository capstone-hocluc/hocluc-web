import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import { formatDate } from '../crud/crud-format'
import type { VideoLibraryItem } from '../../../services/videoLibraryService'
import { formatFileSize, formatVideoDuration } from './video-library-format'
import VideoThumb from './video-thumb'
import VideoUsageList from './video-usage-list'

interface Options {
  readOnly: boolean
  busy: boolean
  onAttach: (video: VideoLibraryItem) => void
  onDelete: (video: VideoLibraryItem) => void
}

/** The library table: the video, the lessons using it, who uploaded it, when, and its actions. A row click previews it. */
export function videoLibraryColumns({
  readOnly,
  busy,
  onAttach,
  onDelete,
}: Options): ColumnDef<VideoLibraryItem>[] {
  return [
    {
      id: 'video',
      header: 'Video',
      cell: ({ row }) => {
        const video = row.original
        const duration = formatVideoDuration(video.durationSeconds)
        return (
          <div className="flex min-w-0 items-center gap-3">
            <VideoThumb fileId={video.fileId} duration={duration === '—' ? undefined : duration} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium break-words text-text-primary">
                {video.title || video.fileName}
              </span>
              <span className="text-sm text-text-tertiary">
                {video.title ? `${video.fileName} · ` : ''}
                {formatFileSize(video.fileSize)}
              </span>
            </div>
          </div>
        )
      },
      meta: { className: 'w-[36%]' },
    },
    {
      id: 'usage',
      header: 'Dùng trong khóa học',
      cell: ({ row }) =>
        row.original.usageCount > 0 ? (
          <VideoUsageList usages={row.original.usages ?? []} total={row.original.usageCount} />
        ) : (
          <span className="text-sm text-text-tertiary">Chưa dùng</span>
        ),
      meta: { className: 'w-[32%]' },
    },
    {
      id: 'uploader',
      header: 'Người tải lên',
      cell: ({ row }) => <span className="text-sm">{row.original.uploadedByName ?? '—'}</span>,
    },
    {
      id: 'createdAt',
      header: 'Ngày tải lên',
      cell: ({ row }) => (
        <span className="text-sm tabular-nums">{formatDate(row.original.createdAt)}</span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const video = row.original
        const used = video.usageCount > 0
        return (
          // the row opens the preview; its buttons do their own thing only
          <div className="flex justify-end gap-2" onClick={(event) => event.stopPropagation()}>
            {!readOnly && (
              <Button
                size="sm"
                appearance="outline"
                disabled={busy}
                onClick={() => onAttach(video)}
              >
                Thêm vào bài
              </Button>
            )}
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
        )
      },
    },
  ]
}
