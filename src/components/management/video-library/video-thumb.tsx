import { Play } from '../../console/icons'

/** A 16:9 tile standing in for a video's picture, with its length in the corner or the upload percent. */
export default function VideoThumb({
  percent,
  duration,
  className = 'w-28',
}: {
  percent?: number
  duration?: string
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative grid aspect-video shrink-0 place-items-center rounded-md bg-linear-to-br from-blue-100 to-blue-200 text-blue-900 ${className}`}
    >
      {percent == null ? (
        <Play size={20} className="fill-current opacity-60" />
      ) : (
        <span className="text-sm font-bold tabular-nums">{percent}%</span>
      )}
      {duration && (
        <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1 text-xs font-medium text-white tabular-nums">
          {duration}
        </span>
      )}
    </div>
  )
}
