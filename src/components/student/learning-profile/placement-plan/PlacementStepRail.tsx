import type { CSSProperties } from 'react'
import { Check } from '../../../console/icons'
import type { PlacementStep } from '../../../../services/placementPlanService'
import { placementStepTone } from './placement-subject'

const line = 'rounded-full bg-[linear-gradient(var(--direction),var(--from),var(--to))]'

/** A stretch of the route's line, its colour running from one stop's colour to the next. */
function RailLine({ from, to, direction, className }: { from: string; to: string; direction: 'to bottom' | 'to right'; className: string }) {
  return <span className={`${line} ${className}`} style={{ '--from': from, '--to': to, '--direction': direction } as CSSProperties} />
}

/**
 * A stop's mark on the route and the line through it. On narrow screens the line runs down beside the cards; in the
 * wide row the mark sits over the middle of its card, and each half of the line meets the next stop's in the gap.
 */
export default function PlacementStepRail({ step, previous, next }: { step: PlacementStep; previous: PlacementStep | null; next: PlacementStep | null }) {
  const tone = placementStepTone(step)
  // Where two stops' halves meet, the line has both colours mixed.
  const meet = (other: PlacementStep) => `color-mix(in oklab, ${tone}, ${placementStepTone(other)})`
  return (
    <div aria-hidden className="flex shrink-0 flex-col items-center xl:flex-row">
      {previous
        ? <RailLine from={meet(previous)} to={tone} direction="to right" className="hidden h-0.5 flex-1 xl:-ml-1.5 xl:block" />
        : <span className="hidden flex-1 xl:block" />}
      <span className="grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white shadow-sm ring-2 ring-surface" style={{ background: tone }}>
        {step.status === 'OWNED' ? <Check size={12} /> : step.order}
      </span>
      {next && <RailLine from={tone} to={placementStepTone(next)} direction="to bottom" className="-mb-3 w-0.5 flex-1 xl:hidden" />}
      {next
        ? <RailLine from={tone} to={meet(next)} direction="to right" className="hidden h-0.5 flex-1 xl:-mr-1.5 xl:block" />
        : <span className="hidden flex-1 xl:block" />}
    </div>
  )
}
