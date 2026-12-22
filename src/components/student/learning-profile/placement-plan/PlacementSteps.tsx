import type { CSSProperties } from 'react'
import type { PlacementStep } from '../../../../services/placementPlanService'
import PlacementStepItem from './PlacementStepItem'
import PlacementStepRail from './PlacementStepRail'

interface PlacementStepsProps {
  steps: PlacementStep[]
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string, owned?: boolean) => void
}

/** The suggested route as one connected path, in the order to take it: a column of stops, a row on wide screens. */
export default function PlacementSteps({ steps, adding, onAdd, onOpenCourse }: PlacementStepsProps) {
  return (
    <ol className="grid gap-3 xl:grid-cols-[repeat(var(--stops),minmax(0,1fr))]" style={{ '--stops': steps.length } as CSSProperties} aria-label="Lộ trình đề xuất">
      {steps.map((step, index) => (
        <li key={step.categoryId} className="flex min-w-0 gap-3 xl:flex-col xl:gap-2">
          <PlacementStepRail step={step} previous={steps[index - 1] ?? null} next={steps[index + 1] ?? null} />
          <PlacementStepItem step={step} adding={adding} onAdd={onAdd} onOpenCourse={onOpenCourse} />
        </li>
      ))}
    </ol>
  )
}
