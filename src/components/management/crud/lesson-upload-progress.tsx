import { Progress } from '../../tailgrids/core/progress'
import type { LessonUpload } from './use-lesson-video-uploads'

/** The line under a lesson while its video uploads: a bar and the percent. */
export default function LessonUploadProgress({ upload }: { upload: LessonUpload }) {
  return (
    <div className="mt-1 flex items-center gap-2" role="status" aria-live="polite">
      <Progress progress={upload.percent} className="max-w-48 flex-1" />
      <span className="text-sm text-text-secondary tabular-nums">
        Đang tải video {upload.percent}%
      </span>
    </div>
  )
}
