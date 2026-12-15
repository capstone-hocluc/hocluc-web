import { Play } from '../../console/icons'
import { useVideoFrame } from './use-video-frame'

/** A 16:9 video frame with the duration in the corner, or a tile showing upload progress. */
export default function VideoThumb({
  fileId,
  percent,
  duration,
  className = 'w-28',
}: {
  fileId?: string
  percent?: number
  duration?: string
  className?: string
}) {
  const { tileRef, src, ready, seekToFrame, showFrame, hideFrame } = useVideoFrame(fileId)

  return (
    <span
      ref={tileRef}
      aria-hidden="true"
      className={`relative grid aspect-video shrink-0 place-items-center overflow-hidden rounded-md bg-linear-to-br from-blue-100 to-blue-200 text-blue-900 ${className}`}
    >
      {percent == null ? (
        <Play size={20} className="fill-current opacity-60" />
      ) : (
        <span className="text-sm font-bold tabular-nums">{percent}%</span>
      )}
      {src && (
        <video
          key={fileId}
          src={src}
          muted
          playsInline
          preload="metadata"
          onLoadedMetadata={seekToFrame}
          onLoadedData={showFrame}
          onSeeked={showFrame}
          onError={hideFrame}
          className={`pointer-events-none absolute inset-0 size-full object-cover ${ready ? '' : 'invisible'}`}
        />
      )}
      {duration && (
        <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1 text-xs font-medium text-white tabular-nums">
          {duration}
        </span>
      )}
    </span>
  )
}
