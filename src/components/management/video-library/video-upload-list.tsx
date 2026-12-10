import { X } from '../../console/icons'
import { Progress } from '../../tailgrids/core/progress'
import type { VideoUpload } from './use-video-uploads'
import VideoThumb from './video-thumb'

/** One row per video being uploaded, above the library table. */
export default function VideoUploadList({
  uploads,
  onDismiss,
}: {
  uploads: VideoUpload[]
  onDismiss: (id: number) => void
}) {
  if (uploads.length === 0) return null
  return (
    <ul className="flex list-none flex-col border-b border-card-border">
      {uploads.map((upload) => (
        <li
          key={upload.id}
          className="flex items-center gap-4 border-b border-card-border px-5 py-3 last:border-b-0"
        >
          <VideoThumb
            percent={upload.error ? undefined : upload.percent}
            className="w-20 sm:w-28"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="truncate font-semibold text-text-primary">{upload.name}</span>
            {upload.error ? (
              <span role="alert" className="text-sm text-danger">
                {upload.error}
              </span>
            ) : (
              <span className="text-sm text-text-tertiary">Đang tải lên · {upload.percent}%</span>
            )}
            {!upload.error && <Progress progress={upload.percent} className="max-w-none" />}
          </div>
          {upload.error && (
            <button
              type="button"
              aria-label={`Bỏ thông báo lỗi của ${upload.name}`}
              onClick={() => onDismiss(upload.id)}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-text-tertiary hover:bg-background-gray-secondary hover:text-text-primary"
            >
              <X size={16} />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
