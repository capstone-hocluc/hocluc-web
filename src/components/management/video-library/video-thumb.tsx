import { Play } from '../../console/icons'

/** A 16:9 tile standing in for a video's picture; shows the upload percent while it uploads. */
export default function VideoThumb({
  percent,
  className = 'w-28',
}: {
  percent?: number
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      className={`grid aspect-video shrink-0 place-items-center rounded-md bg-linear-to-br from-blue-100 to-blue-200 text-blue-900 ${className}`}
    >
      {percent == null ? (
        <Play size={20} className="fill-current opacity-60" />
      ) : (
        <span className="text-sm font-bold tabular-nums">{percent}%</span>
      )}
    </div>
  )
}
