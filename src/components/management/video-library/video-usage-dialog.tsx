import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import Notice from '../../console/notice'
import { RefreshCw } from '../../console/icons'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getVideoUsage, type VideoLibraryItem } from '../../../services/videoLibraryService'

/** Every lesson that uses the video, as course → chapter → lesson. */
export default function VideoUsageDialog({
  video,
  onClose,
}: {
  video: VideoLibraryItem
  onClose: () => void
}) {
  const resource = useScheduleResource(`video-usage:${video.fileId}`, () =>
    getVideoUsage(video.fileId)
  )
  const usages = resource.data ?? []

  return (
    <ConsoleDialog open title="Nơi dùng video" onClose={onClose} maxWidth={640}>
      {resource.status === 'loading' || resource.status === 'idle' ? (
        <div role="status" aria-label="Đang tải" className="flex flex-col">
          {[0, 1, 2].map((row) => (
            <div key={row} className="border-b border-card-border py-3 last:border-b-0">
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : resource.status !== 'ready' ? (
        <Notice tone="danger">
          {resource.errorMessage || 'Không tải được nơi dùng video.'}
          <Button size="sm" appearance="outline" onClick={resource.reload}>
            <RefreshCw size={14} />
            Thử lại
          </Button>
        </Notice>
      ) : usages.length === 0 ? (
        <p className="text-sm text-text-tertiary">Chưa bài nào dùng video này.</p>
      ) : (
        <ul className="flex list-none flex-col">
          {usages.map((usage) => (
            <li
              key={usage.lessonVideoId}
              className="border-b border-card-border py-3 text-sm text-text-primary last:border-b-0"
            >
              {usage.courseTitle ?? 'Khóa đã xóa'}
              {usage.chapterTitle ? ` · ${usage.chapterTitle}` : ''} · {usage.lessonTitle}
            </li>
          ))}
        </ul>
      )}
    </ConsoleDialog>
  )
}
