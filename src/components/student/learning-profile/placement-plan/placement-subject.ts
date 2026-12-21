import type { ComponentType } from 'react'
import type { PlacementStep } from '../../../../services/placementPlanService'
import { BarChart3, BookOpen, Calculator, FlaskConical, Languages, TrendingUp } from '../../../console/icons'
import { subjectFor, type SubjectStyle } from '../../../landing-page/course-subjects'

type IconComponent = ComponentType<{ size?: number; className?: string }>

const ICONS: Record<string, IconComponent> = {
  'tieng-viet': BookOpen,
  'tieng-anh': Languages,
  toan: Calculator,
  logic: BarChart3,
  'khoa-hoc': FlaskConical,
  chung: TrendingUp,
}

/** The subject's colours and glyph, from the same table the course catalogue uses. */
export function placementSubject(categoryName: string | null | undefined): SubjectStyle & { Icon: IconComponent } {
  const subject = subjectFor(categoryName)
  return { ...subject, Icon: ICONS[subject.key] ?? BookOpen }
}

/** A stop's colour on the route: green once owned, grey with no course for it, otherwise its subject's. */
export function placementStepTone(step: PlacementStep) {
  if (step.status === 'OWNED') return 'var(--color-success)'
  if (step.status === 'NO_COURSE') return '#94a3b8'
  return placementSubject(step.categoryName).tone
}
