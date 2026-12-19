import type { PlacementStep } from '../../../../services/placementPlanService'
import PlacementStepItem from './PlacementStepItem'

interface PlacementStepsProps {
  steps: PlacementStep[]
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string, owned?: boolean) => void
}

/** The suggested route as one row of course cards, numbered in the order to take them; it wraps on narrow screens. */
export default function PlacementSteps({ steps, adding, onAdd, onOpenCourse }: PlacementStepsProps) {
  return (
    <ol className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-3" aria-label="Lộ trình đề xuất">
      {steps.map((step) => (
        <PlacementStepItem key={step.categoryId} step={step} adding={adding} onAdd={onAdd} onOpenCourse={onOpenCourse} />
      ))}
    </ol>
  )
}
