import type { ReactNode } from 'react'
import Card from '../../../console/card'
import { sectionAnchor, type SectionId } from './course-form-sections'

export default function CourseContentSection({
  id,
  title,
  children,
}: {
  id: SectionId
  title: string
  children: ReactNode
}) {
  return (
    <Card id={sectionAnchor(id)} className="flex scroll-mt-4 flex-col gap-4">
      <h2 className="text-base font-semibold text-text-primary">{title}</h2>
      {children}
    </Card>
  )
}
