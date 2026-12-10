import type { ColumnDef } from '@tanstack/react-table'
import { Eye, MapPin, Trash2 } from '../../console/icons'
import { IconAction, RowActions } from '../../console/icon-action'
import Status from '../../console/status'
import { formatDate } from '../crud/crud-format'
import type { VideoLibraryItem } from '../../../services/videoLibraryService'
import { formatFileSize, formatVideoDuration } from './video-library-format'

interface Options {
  readOnly: boolean
  busy: boolean
  onPreview: (video: VideoLibraryItem) => void
  onUsage: (video: VideoLibraryItem) => void
  onDelete: (video: VideoLibraryItem) => void
}

export function videoLibraryColumns(o: Options): ColumnDef<VideoLibraryItem>[] {
  return [
    {
      id: 'name',
      header: 'Video',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-text-primary">{row.original.fileName}</span>
          {row.original.title && row.original.title !== row.original.fileName && (
            <span className="truncate text-sm text-text-tertiary">{row.original.title}</span>
          )}
        </div>
      ),
    },
    {
      id: 'duration',
      header: 'Thời lượng',
      enableSorting: false,
      meta: { className: 'w-28' },
      cell: ({ row }) => (
        <span className="tabular-nums">{formatVideoDuration(row.original.durationSeconds)}</span>
      ),
    },
    {
      id: 'size',
      header: 'Dung lượng',
      enableSorting: false,
      meta: { className: 'w-28' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap">{formatFileSize(row.original.fileSize)}</span>
      ),
    },
    {
      id: 'uploader',
      header: 'Người tải',
      enableSorting: false,
      meta: { className: 'w-40' },
      cell: ({ row }) => row.original.uploadedByName ?? '—',
    },
    {
      id: 'createdAt',
      header: 'Ngày tải',
      enableSorting: false,
      meta: { className: 'w-28' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap">{formatDate(row.original.createdAt)}</span>
      ),
    },
    {
      id: 'usage',
      header: 'Sử dụng',
      enableSorting: false,
      meta: { className: 'w-36' },
      cell: ({ row }) =>
        row.original.usageCount > 0 ? (
          <Status tone="info">Đang dùng · {row.original.usageCount} bài</Status>
        ) : (
          <Status tone="neutral">Chưa dùng</Status>
        ),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { className: 'w-32 text-right' },
      cell: ({ row }) => (
        <RowActions>
          <IconAction
            label="Xem trước"
            icon={Eye}
            disabled={o.busy}
            onClick={() => o.onPreview(row.original)}
          />
          <IconAction
            label="Nơi dùng"
            icon={MapPin}
            disabled={o.busy}
            onClick={() => o.onUsage(row.original)}
          />
          {!o.readOnly && (
            <IconAction
              label={
                row.original.usageCount > 0 ? 'Đang dùng ở bài học, gỡ khỏi bài trước' : 'Xóa video'
              }
              icon={Trash2}
              variant="danger"
              disabled={o.busy || row.original.usageCount > 0}
              onClick={() => o.onDelete(row.original)}
            />
          )}
        </RowActions>
      ),
    },
  ]
}
