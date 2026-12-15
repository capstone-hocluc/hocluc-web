import { useRef } from 'react'
import { IconAction } from '../../console/icon-action'
import { Upload } from '../../console/icons'
import { VIDEO_UPLOAD_TYPES } from '../../../services/fileService'
import { uploadLessonVideo } from './use-lesson-video-uploads'

/** The upload button of a video lesson row: picks a file and sends it to the lesson in the background. */
export default function LessonVideoUploadAction({
  lesson,
  disabled,
  onDone,
}: {
  lesson: { id: string; title: string }
  disabled?: boolean
  onDone: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <IconAction
        hover="info"
        label={`Tải video lên bài ${lesson.title}`}
        icon={Upload}
        disabled={disabled}
        onClick={() => input.current?.click()}
      />
      <input
        ref={input}
        type="file"
        accept={VIDEO_UPLOAD_TYPES.join(',')}
        aria-label={`Chọn video cho bài ${lesson.title}`}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) uploadLessonVideo(lesson, file, onDone)
        }}
      />
    </>
  )
}
