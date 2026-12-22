import Button from '../../console/button'
import Status from '../../console/status'
import { Pencil, Plus } from '../../console/icons'
import type { LessonLabelsResponse, LessonVideoLabels } from '../../../types/lessonLabels'
import { formatVideoDuration } from '../video-library/video-library-format'
import VideoThumb from '../video-library/video-thumb'

const labelled = (video: LessonVideoLabels) => video.microSkills.length > 0 || video.markers.length > 0

/** The level under a lesson: its videos, each with the micro-skills and time markers it carries. */
export default function LessonVideoRows({
  id,
  lessonTitle,
  labels,
  videos,
  disabled,
  onLabel,
}: {
  id: string
  lessonTitle: string
  labels: LessonLabelsResponse
  videos: LessonVideoLabels[]
  disabled?: boolean
  /** Opens the labels of one video; left out when the viewer may not label. */
  onLabel?: (videoId: string) => void
}) {
  const names = new Map(
    labels.skills.flatMap((skill) => skill.microSkills.map((micro) => [micro.code, micro.nameVi] as const))
  )
  return (
    <ul
      id={id}
      aria-label={`Video của ${lessonTitle}`}
      className="ml-14 w-full divide-y divide-card-border border-l border-card-border pl-4"
    >
      {videos.map((video) => (
        <li key={video.videoId} className="flex flex-wrap items-start gap-3 py-2.5">
          <VideoThumb
            fileId={video.fileId ?? undefined}
            duration={video.durationSeconds ? formatVideoDuration(video.durationSeconds) : undefined}
            className="w-36"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-text-primary">{video.title}</p>
            {video.microSkills.length > 0 ? (
              <div className="mt-1 flex flex-wrap gap-1">
                {video.microSkills.map((micro) => (
                  <Status key={micro.code} tone="info">
                    {micro.nameVi ?? micro.code}
                  </Status>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-tertiary">Chưa gắn micro skill</p>
            )}
            {video.markers.length > 0 && (
              <ul className="mt-1 flex flex-col gap-0.5" aria-label={`Mốc thời gian của ${video.title}`}>
                {[...video.markers]
                  .sort((a, b) => a.second - b.second)
                  .map((marker) => (
                    <li key={marker.id} className="flex min-w-0 gap-2 text-xs text-text-secondary">
                      <span className="shrink-0 tabular-nums">{formatVideoDuration(marker.second) === '—' ? '00:00' : formatVideoDuration(marker.second)}</span>
                      <span className="truncate" title={names.get(marker.microSkillCode)}>
                        {marker.title} ({marker.microSkillCode})
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
          {onLabel && (
            <Button
              size="sm"
              appearance="outline"
              aria-label={`${labelled(video) ? 'Sửa' : 'Gắn'} micro skill cho video ${video.title}`}
              disabled={disabled}
              onClick={() => onLabel(video.videoId)}
            >
              {labelled(video) ? <Pencil size={14} /> : <Plus size={14} />}
              {labelled(video) ? 'Sửa micro skill' : 'Gắn micro skill'}
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}
