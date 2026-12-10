import { Progress } from '../../tailgrids/core/progress'
import { videoUploadLabel, type VideoUploadProgress } from './course-save-steps'

/** The matched video on its way into the library while the course is being saved. */
export default function CourseVideoUploadProgress({
  fileName,
  progress,
}: {
  fileName: string
  progress: VideoUploadProgress
}) {
  return (
    <div className="flex flex-col gap-1.5" role="status">
      <span className="truncate text-sm font-medium text-text-primary">{fileName}</span>
      <span className="text-sm text-text-tertiary">{videoUploadLabel(progress)}</span>
      <Progress progress={progress.percent} className="max-w-none" />
    </div>
  )
}
