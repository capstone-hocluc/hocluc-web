import type { OutcomeCheckpoint, StudentOutcome } from '../../../../services/outcomeProgressService'
import { formatMasteryPercent, formatThresholdPercent } from './outcome-progress-format'

interface OutcomeDumbbellProps {
  outcome: StudentOutcome
  checkpoints: OutcomeCheckpoint[]
  passThreshold: number
}

function clampPercent(mastery: number | null) {
  if (mastery == null) return null
  return Math.max(0, Math.min(100, mastery * 100))
}

/** Entry dot, mid-checkpoint dots, arrow to the last checkpoint and the 70% threshold line. */
export default function OutcomeDumbbell({ outcome, checkpoints, passThreshold }: OutcomeDumbbellProps) {
  const points = new Map(outcome.points.map((point) => [point.checkpointKey, point.mastery]))
  const entryCheckpoint = checkpoints.find((checkpoint) => checkpoint.kind === 'ENTRY')
  const lastCheckpoint = [...checkpoints].reverse().find((checkpoint) => checkpoint.kind === 'END' || checkpoint.kind === 'CURRENT')
    ?? checkpoints[checkpoints.length - 1]
  const midCheckpoints = checkpoints.filter((checkpoint) => checkpoint.kind === 'MID')

  const entryMastery = entryCheckpoint ? (points.get(entryCheckpoint.key) ?? null) : null
  const lastMastery = lastCheckpoint ? (points.get(lastCheckpoint.key) ?? null) : null
  const entryPercent = clampPercent(entryMastery)
  const lastPercent = clampPercent(lastMastery)
  const threshold = passThreshold > 0 ? passThreshold : 0.7
  const thresholdPercent = Math.max(0, Math.min(100, threshold * 100))
  const hasData = entryPercent != null || lastPercent != null
  const hasDirection = entryPercent != null && lastPercent != null && Math.abs(lastPercent - entryPercent) >= 2
  const movesRight = lastPercent != null && entryPercent != null && lastPercent > entryPercent

  const entryLabel = entryCheckpoint?.label ?? 'Vào khóa'
  const lastLabel = lastCheckpoint?.label ?? 'Hiện tại'
  const label = `${entryLabel} ${formatMasteryPercent(entryMastery)} đến ${lastLabel} ${formatMasteryPercent(lastMastery)}, ngưỡng ${formatThresholdPercent(threshold)}%`

  return (
    <div className="space-y-1">
      <div className="relative pt-5">
        <span
          className="absolute top-0 -translate-x-1/2 text-[11px] font-bold whitespace-nowrap text-practice"
          style={{ left: `clamp(3.25rem, ${thresholdPercent}%, calc(100% - 3.25rem))` }}
        >
          Ngưỡng {formatThresholdPercent(threshold)}%
        </span>
        <div role="img" aria-label={label} className="relative h-8">
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line" />
          <span
            aria-hidden="true"
            className="absolute top-1/2 h-8 w-0 -translate-x-1/2 -translate-y-1/2 border-l-2 border-dashed border-practice"
            style={{ left: `${thresholdPercent}%` }}
          />
          {hasDirection && (
            <>
              <span
                aria-hidden="true"
                className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-primary opacity-40"
                style={{
                  left: `${Math.min(entryPercent!, lastPercent!)}%`,
                  width: `${Math.abs(lastPercent! - entryPercent!)}%`,
                }}
              />
              <span
                aria-hidden="true"
                className="absolute top-1/2 -translate-y-1/2"
                style={{
                  left: movesRight ? `calc(${lastPercent}% - 18px)` : `calc(${lastPercent}% + 10px)`,
                  width: 0,
                  height: 0,
                  borderTop: '5px solid transparent',
                  borderBottom: '5px solid transparent',
                  [movesRight ? 'borderLeft' : 'borderRight']: '8px solid var(--color-primary)',
                }}
              />
            </>
          )}
          {midCheckpoints.map((checkpoint) => {
            const masteryPercent = clampPercent(points.get(checkpoint.key) ?? null)
            if (masteryPercent == null) return null
            return (
              <span
                key={checkpoint.key}
                title={`${checkpoint.label}: ${formatMasteryPercent(points.get(checkpoint.key))}`}
                className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-assess"
                style={{ left: `${masteryPercent}%` }}
              />
            )
          })}
          {entryPercent != null && (
            <span
              aria-hidden="true"
              className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primary-dark shadow-sm"
              style={{ left: `${entryPercent}%` }}
            />
          )}
          {lastPercent != null && (
            <span
              aria-hidden="true"
              className={`absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow-sm ${lastMastery != null && lastMastery >= threshold ? 'bg-practice' : 'bg-warning'}`}
              style={{ left: `${lastPercent}%` }}
            />
          )}
          {!hasData && (
            <span className="absolute inset-0 grid place-items-center text-sm font-semibold text-text-body">
              <span className="rounded-full bg-surface px-2">Chưa có dữ liệu đánh giá</span>
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-text-body">
        <span>
          {entryLabel}:{' '}
          <strong className="text-base font-bold text-primary-text">{formatMasteryPercent(entryMastery)}</strong>
        </span>
        <span>
          {lastLabel}:{' '}
          <strong className={`text-base font-bold ${lastMastery != null && lastMastery >= threshold ? 'text-practice' : 'text-text-heading'}`}>
            {formatMasteryPercent(lastMastery)}
          </strong>
        </span>
      </div>
    </div>
  )
}
