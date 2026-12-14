import type { ClassOutcomeSummary } from '../../../services/outcomeProgressService'

/** Compact CLO header: only the code is visible; the description lives in the tooltip. */
export default function OutcomeCloHeaderCell({ outcome }: { outcome: ClassOutcomeSummary }) {
  return (
    <th
      scope="col"
      title={outcome.description}
      aria-label={`${outcome.code}: ${outcome.description}`}
      className="h-20 w-28 min-w-28 max-w-28 cursor-help border-b border-l border-card-border bg-background-gray-secondary px-2 text-center align-middle first:border-l-0"
    >
      <span className="block text-sm font-bold text-text-primary">{outcome.code}</span>
    </th>
  )
}
