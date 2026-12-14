import { formatScore } from './goal-route-format'

interface GoalGapScaleProps {
  current: number | null
  target: number | null
  scaleMax: number
}

function labelPosition(percent: number) {
  return `clamp(4.5rem, ${percent}%, calc(100% - 4.5rem))`
}

/** A 0-scaleMax scale with the estimated current score and the target score as two markers. */
export default function GoalGapScale({ current, target, scaleMax }: GoalGapScaleProps) {
  const max = scaleMax > 0 ? scaleMax : 1200
  const percent = (value: number) => Math.max(0, Math.min(100, (value / max) * 100))
  const currentPercent = current != null ? percent(current) : null
  const targetPercent = target != null ? percent(target) : null
  const gapStart = currentPercent != null && targetPercent != null ? Math.min(currentPercent, targetPercent) : null
  const gapWidth = currentPercent != null && targetPercent != null ? Math.abs(targetPercent - currentPercent) : 0

  return (
    <div
      role="img"
      aria-label={`Thang điểm 0 đến ${formatScore(max)}: hiện tại ước tính ${current != null ? `${formatScore(current)} điểm` : 'chưa có'}, mục tiêu ${target != null ? `${formatScore(target)} điểm` : 'chưa có'}`}
      className="space-y-2"
    >
      <div className="relative h-11">
        {targetPercent != null && target != null && (
          <div className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center" style={{ left: labelPosition(targetPercent) }}>
            <span className="text-xs font-semibold whitespace-nowrap text-text-body">Mục tiêu</span>
            <strong className="text-[28px] leading-none font-extrabold text-practice">{formatScore(target)}</strong>
          </div>
        )}
      </div>
      <div className="relative h-3.5 rounded-full bg-line-soft">
        {gapStart != null && gapWidth > 0 && (
          <span className="absolute top-0 h-full rounded-full bg-badge-warning-bg" style={{ left: `${gapStart}%`, width: `${gapWidth}%` }} />
        )}
        {currentPercent != null && (
          <span className="absolute top-0 left-0 h-full rounded-full bg-primary" style={{ width: `${currentPercent}%` }} />
        )}
        {targetPercent != null && (
          <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-practice shadow-sm" style={{ left: `${targetPercent}%` }} />
        )}
        {currentPercent != null && (
          <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-primary-dark shadow-sm" style={{ left: `${currentPercent}%` }} />
        )}
      </div>
      <div className="flex justify-between text-xs font-semibold text-text-body">
        <span>0</span>
        <span>{formatScore(max)}</span>
      </div>
      <div className="relative h-11">
        {currentPercent != null && current != null && (
          <div className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: labelPosition(currentPercent) }}>
            <strong className="text-[28px] leading-none font-extrabold text-primary-text">{formatScore(current)}</strong>
            <span className="text-xs font-semibold whitespace-nowrap text-text-body">Hiện tại (ước tính)</span>
          </div>
        )}
      </div>
    </div>
  )
}
