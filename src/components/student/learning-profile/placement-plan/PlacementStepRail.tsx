import type { CSSProperties } from 'react'
import { Check } from '../../../console/icons'
import type { PlacementStep } from '../../../../services/placementPlanService'
import { placementStepTone } from './placement-subject'

/**
 * A stop's number on the route and the line on to the next stop, blending the two stops' colours. The line runs down
 * beside the cards on narrow screens and across above them on wide ones, bridging the gap to the next stop.
 */
export default function PlacementStepRail({ step, next }: { step: PlacementStep; next: PlacementStep | null }) {
  const tone = placementStepTone(step)
  return (
    <div aria-hidden className="flex shrink-0 flex-col items-center xl:flex-row">
      <span className="grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold text-white shadow-sm ring-4 ring-surface" style={{ background: tone }}>
        {step.status === 'OWNED' ? <Check size={16} /> : step.order}
      </span>
      {next && (
        <span className="-mb-3 w-1 flex-1 rounded-full bg-[linear-gradient(to_bottom,var(--from),var(--to))] xl:mb-0 xl:-mr-3 xl:h-1 xl:w-auto xl:bg-[linear-gradient(to_right,var(--from),var(--to))]"
          style={{ '--from': tone, '--to': placementStepTone(next) } as CSSProperties} />
      )}
    </div>
  )
}
