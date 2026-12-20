import type { StreakLengthBand } from '../../../../services/streakAdminService'

const bandLabel = (band: StreakLengthBand) => (band.to === null ? `${band.from}+ ngày` : `${band.from}–${band.to} ngày`)

/** One bar per length band, sized against the largest band. */
export default function StreakLengthBars({ bands }: { bands: StreakLengthBand[] }) {
  const largest = Math.max(1, ...bands.map((band) => band.students))
  return (
    <ul className="mt-4 flex flex-col gap-3">
      {bands.map((band) => (
        <li key={band.from} className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-3 text-sm">
          <span className="font-medium text-text-secondary">{bandLabel(band)}</span>
          <span className="h-3 overflow-hidden rounded-full bg-background-gray-secondary" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-warning-500"
              style={{ width: `${(band.students / largest) * 100}%` }}
            />
          </span>
          <span className="text-right text-base font-semibold tabular-nums text-text-primary">{band.students}</span>
        </li>
      ))}
    </ul>
  )
}
