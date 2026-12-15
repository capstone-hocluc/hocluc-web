import { Tabs, TabsList, TabsTrigger } from '../../ui/Tabs'
import type { CourseLivePhase } from '../../../services/courseService'
import styles from './CourseExams.module.css'

/** The picker value for classes that belong to no phase. */
export const UNPHASED_LIVE_CLASSES = 'chung'

interface CourseLivePhasePickerProps {
  phases: CourseLivePhase[]
  hasUnphased: boolean
  value: string
  onChange: (value: string) => void
}

function CourseLivePhasePicker({ phases, hasUnphased, value, onChange }: CourseLivePhasePickerProps) {
  if (phases.length + (hasUnphased ? 1 : 0) < 2) return null

  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList data-pill-tabs="" aria-label="Chọn giai đoạn học" className={styles.filters}>
        {phases.map((phase) => (
          <TabsTrigger key={phase.id} value={phase.id}>
            {phase.name}
          </TabsTrigger>
        ))}
        {hasUnphased && <TabsTrigger value={UNPHASED_LIVE_CLASSES}>Chung</TabsTrigger>}
      </TabsList>
    </Tabs>
  )
}

export default CourseLivePhasePicker
