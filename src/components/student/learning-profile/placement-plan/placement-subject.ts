import type { ComponentType } from 'react'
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
