import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import Notice from '../../console/notice'
import { RefreshCw } from '../../console/icons'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getVideoPreviewUrl, type VideoLibraryItem } from '../../../services/videoLibraryService'

/** Plays the video through a presigned link that lives 15 minutes. */
export default function VideoPreviewDialog({
  video,
  onClose,
}: {
  video: VideoLibraryItem
  onClose: () => void
}) {
  const resource = useScheduleResource(`video-preview:${video.fileId}`, () =>
    getVideoPreviewUrl(video.fileId)
  )

  return (
    <ConsoleDialog open title="Xem trước video" onClose={onClose} maxWidth={860}>
      {resource.status === 'loading' || resource.status === 'idle' ? (
        <div role="status" aria-label="Đang tải">
          <Skeleton className="aspect-video w-full rounded-lg" />
        </div>
      ) : resource.status !== 'ready' || !resource.data ? (
        <Notice tone="danger">
          {resource.errorMessage || 'Không lấy được liên kết xem trước.'}
          <Button size="sm" appearance="outline" onClick={resource.reload}>
            <RefreshCw size={14} />
            Thử lại
          </Button>
        </Notice>
      ) : (
        <video
          controls
          src={resource.data.url}
          className="aspect-video w-full rounded-lg bg-black"
          aria-label={video.fileName}
        />
      )}
    </ConsoleDialog>
  )
}
