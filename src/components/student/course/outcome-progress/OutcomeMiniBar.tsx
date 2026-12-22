interface OutcomeMiniBarProps {
  /** On entering the course, 0–1; null when not measured. */
  entry: number | null
  /** Now, 0–1; null when not measured. */
  current: number | null
  threshold: number
  label: string
}

const percent = (value: number) => `${value * 100}%`

/** A slim bar: filled to the current level, a dot where the course started, a tick at the pass mark. */
export default function OutcomeMiniBar({ entry, current, threshold, label }: OutcomeMiniBarProps) {
  const passed = current != null && current >= threshold
  return (
    <span role="img" aria-label={label} title={label} className="relative block h-2 w-full rounded-full bg-line-soft">
      {current != null && (
        <span aria-hidden="true" className={`absolute inset-y-0 left-0 rounded-full ${passed ? 'bg-practice' : 'bg-primary'}`}
          style={{ width: percent(current) }} />
      )}
      {entry != null && (
        <span aria-hidden="true" className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primary-dark"
          style={{ left: percent(entry) }} />
      )}
      <span aria-hidden="true" className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-practice" style={{ left: percent(threshold) }} />
    </span>
  )
}
