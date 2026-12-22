import { useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { RefreshCw } from '../console/icons'
import MascotState from '../common/MascotState'
import type { LessonDetail } from '../../services/lessonService'
import Button from '../ui/Button'
import Notice from '../ui/Notice'
import Skeleton from '../ui/Skeleton'
import { bySequence } from '../../lib/sequence'
import { safeExternalUrl } from '../../lib/scheduling'
import LessonMarkdown from './LessonMarkdown'
import { MAX_STREAM_RETRIES, useVideoSession } from './use-video-session'
import LessonVideoPlayer from './video-player/lesson-video-player'

interface LessonContentProps {
  lesson: LessonDetail
  videoRef: RefObject<HTMLVideoElement | null>
  onTimeUpdate: () => void
  onPause: () => void
  /** Heartbeat and end-of-video checkpoint; the page owns the progress request. */
  onProgressCheckpoint?: () => void
  activeVideoId?: string
  /** Start this video from this second instead of the saved watch position. */
  startAt?: { videoId: string; seconds: number } | null
  onSelectVideo?: (videoId: string) => void
  hideVideoChooser?: boolean
  textFooter?: ReactNode
}

const surface = 'overflow-hidden rounded-2xl border border-line-card bg-surface shadow-card'

function EmptyContent({
  title,
  message,
  footer,
  heading,
}: {
  title: string
  message: string
  footer?: ReactNode
  heading?: ReactNode
}) {
  return (
    <div className={`${surface} flex min-h-[220px] flex-col justify-center gap-4 p-[30px]`}>
      {heading}
      <MascotState title={title} message={message} />
      {footer}
    </div>
  )
}

function LessonContent({
  lesson,
  videoRef,
  onTimeUpdate,
  onPause,
  onProgressCheckpoint,
  activeVideoId,
  startAt,
  onSelectVideo,
  hideVideoChooser = false,
  textFooter,
}: LessonContentProps) {
  const hasAccess = lesson.owned || lesson.preview
  const videos = bySequence(lesson.videos ?? [])
  const [selectedVideoId, setSelectedVideoId] = useState('')
  const selectedVideo =
    videos.find((video) => video.id === (activeVideoId ?? selectedVideoId)) ?? videos[0]
  const selectedVideoIdForStream = selectedVideo?.id ?? ''
  const session = useVideoSession({
    lessonId: lesson.id,
    videoId: selectedVideoIdForStream,
    enabled: hasAccess && (lesson.contentType === 'VIDEO' || videos.length > 0),
    videoRef,
    resumeSeconds:
      startAt && startAt.videoId === selectedVideoIdForStream
        ? startAt.seconds
        : lesson.progress?.videos?.find((item) => item.videoId === selectedVideoIdForStream)
          ?.watchedSeconds ?? 0,
    onHeartbeat: () => onProgressCheckpoint?.(),
  })

  if (!hasAccess) {
    return (
      <EmptyContent
        title="Chưa thể xem bài học"
        message="Bạn chưa có quyền truy cập bài học này."
      />
    )
  }

  if (lesson.contentType === 'VIDEO' || videos.length > 0) {
    if (!selectedVideo) {
      const hasLegacyVideoUrl = Boolean(lesson.videoUrl?.trim())
      return (
        <EmptyContent
          title={hasLegacyVideoUrl ? 'Video cũ cần được cập nhật' : 'Video chưa sẵn sàng'}
          message={
            hasLegacyVideoUrl
              ? 'Bài học đang dùng liên kết video cũ, chưa có mã video để lấy stream theo quyền. Video sẽ phát lại khi dữ liệu được chuyển sang định dạng mới.'
              : 'Video của bài học này hiện chưa sẵn sàng.'
          }
        />
      )
    }

    return (
      <section className="flex flex-col gap-3" aria-label="Video bài học">
        {videos.length > 1 && !hideVideoChooser && (
          <div className="flex flex-wrap gap-2" aria-label="Chọn video bài học">
            {videos.map((video, index) => {
              const isSelected = video.id === selectedVideo.id
              return (
                <Button
                  key={video.id}
                  size="sm"
                  variant="primary"
                  appearance={isSelected ? 'fill' : 'outline'}
                  aria-pressed={isSelected}
                  onClick={() =>
                    onSelectVideo ? onSelectVideo(video.id) : setSelectedVideoId(video.id)
                  }
                >
                  {video.title || `Video ${index + 1}`}
                </Button>
              )
            })}
          </div>
        )}

        {session.status === 'ready' && session.streamUrl ? (
          <LessonVideoPlayer
            key={selectedVideo.id}
            src={session.streamUrl}
            title={selectedVideo.title || lesson.title}
            videoRef={videoRef}
            onRateChange={session.setRate}
            onLoadedMetadata={session.handleLoadedMetadata}
            onError={session.handlePlayerError}
            onTimeUpdate={onTimeUpdate}
            onPause={onPause}
            onEnded={onProgressCheckpoint}
          />
        ) : (
          <div className="grid aspect-video max-h-[66dvh] w-full place-items-center overflow-hidden rounded-2xl bg-[#0b1020] shadow-card">
            {session.status === 'forbidden' ? (
              <div className="flex w-full flex-col items-center gap-3 p-5">
                <Notice tone="warning" className="max-w-[680px] justify-center text-center">
                  {session.message}
                </Notice>
              </div>
            ) : session.status === 'error' ? (
              <div className="flex w-full flex-col items-center gap-3 p-5">
                <Notice tone="warning" className="max-w-[680px] justify-center text-center">
                  {session.message}
                </Notice>
                {session.retryCount < MAX_STREAM_RETRIES ? (
                  <Button size="sm" variant="primary" appearance="outline" onClick={session.retry}>
                    <RefreshCw aria-hidden="true" />
                    Thử lấy liên kết mới ({session.retryCount + 1}/{MAX_STREAM_RETRIES})
                  </Button>
                ) : (
                  <p
                    className="m-0 text-center text-sm font-semibold text-text-secondary"
                    role="status"
                  >
                    Đã hết số lần thử lại cho video này. Hãy quay lại sau hoặc chọn video khác.
                  </p>
                )}
              </div>
            ) : (
              <div className="relative w-full max-w-[854px]">
                <Skeleton className="aspect-video w-full rounded-none" />
                <p className="absolute inset-x-3 bottom-3 text-center text-sm font-medium text-white">
                  Đang lấy liên kết phát video…
                </p>
              </div>
            )}
          </div>
        )}
        {(lesson.contentType === 'TEXT' || lesson.contentType === 'ARTICLE') && (
          <LessonReading lesson={lesson} textFooter={textFooter} />
        )}
      </section>
    )
  }

  if (lesson.contentType === 'TEXT' || lesson.contentType === 'ARTICLE') {
    return <LessonReading lesson={lesson} textFooter={textFooter} />
  }

  return (
    <EmptyContent
      title="Chưa hỗ trợ loại nội dung này"
      message="Nội dung bài học này chưa được hỗ trợ."
    />
  )
}

function LessonReading({ lesson, textFooter }: { lesson: LessonDetail; textFooter?: ReactNode }) {
  const heading = (
    <h1 className="text-xl font-bold leading-snug text-text-heading">{lesson.title}</h1>
  )
  if (!lesson.content) {
    return (
      <EmptyContent
        title="Nội dung chưa sẵn sàng"
        message="Nội dung của bài học này hiện chưa sẵn sàng."
        footer={textFooter}
        heading={heading}
      />
    )
  }
  const documentUrl = safeExternalUrl(lesson.content.trim())
  if (documentUrl && /\.pdf$/i.test(new URL(documentUrl).pathname)) {
    return (
      <section className={surface} aria-label="Tài liệu bài học">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-6 py-4 max-[640px]:px-4">
          {heading}
          <Button asChild size="sm" appearance="outline">
            <a href={documentUrl} target="_blank" rel="noopener noreferrer">
              Mở tài liệu
            </a>
          </Button>
        </div>
        <iframe
          src={documentUrl}
          title={`Tài liệu: ${lesson.title}`}
          className="h-[65dvh] min-h-80 w-full border-0"
        />
        {textFooter && <div className="px-6 pb-5 max-[640px]:px-4">{textFooter}</div>}
      </section>
    )
  }
  return (
    <div
      className={`${surface} flex flex-col gap-3.5 p-6 text-base leading-[1.75] text-text-body max-[640px]:p-4`}
    >
      <header className="border-b border-line-soft pb-4">{heading}</header>
      <LessonMarkdown content={lesson.content} />
      {textFooter}
    </div>
  )
}

export default LessonContent
