import type { PlacementStep } from '../../../../services/placementPlanService'
import PlacementStepItem from './PlacementStepItem'

interface PlacementStepsProps {
  steps: PlacementStep[]
  adding: string | null
  onAdd: (courseId: string) => void
  onOpenCourse: (courseId: string, owned?: boolean) => void
}

/** The suggested order as a timeline: one node per subject, the course to take beside it. */
export default function PlacementSteps({ steps, adding, onAdd, onOpenCourse }: PlacementStepsProps) {
  return (
    <ol className="space-y-0" aria-label="Thứ tự học đề xuất">
      {steps.map((step, index) => (
        <PlacementStepItem key={step.categoryId} step={step} last={index === steps.length - 1} adding={adding} onAdd={onAdd} onOpenCourse={onOpenCourse} />
      ))}
    </ol>
  )
}
