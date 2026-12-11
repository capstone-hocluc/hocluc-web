import LiveStripCard from './LiveStripCard'
import LiveStripSkeleton from './LiveStripSkeleton'
import type { ConsoleLiveClass } from '../../../services/liveClassService'

interface LiveStripProps {
  classes: ConsoleLiveClass[]
  loading?: boolean
  /** Called once a seat or the feedback changed, so the strip can reload. */
  onChanged?: () => void
  className?: string
}

/** The classes on now or coming soon. Without one, the strip renders nothing at all. */
export default function LiveStrip({ classes, loading = false, onChanged, className }: LiveStripProps) {
  if (loading) return <LiveStripSkeleton className={className} />
  if (classes.length === 0) return null

  return (
    <section aria-label="Đang live và sắp live" className={className}>

      <div className="flex snap-x gap-4 overflow-x-auto pb-1">
        {classes.map((liveClass) => (
          <LiveStripCard key={liveClass.id} liveClass={liveClass} onChanged={onChanged} />
        ))}
      </div>
    </section>
  )
}
