import type { ReactNode } from 'react'
import { sectionAnchor, type SectionId } from './course-form-sections'

// One block of the course form; the tab already names it when it fills a whole step.
export default function CourseContentSection({
  id,
  title,
  children,
}: {
  id: SectionId
  title?: string
  children: ReactNode
}) {
  return (
    <section
      id={sectionAnchor(id)}
      className="flex scroll-mt-4 flex-col gap-4 border-t border-card-border pt-6 first:border-t-0 first:pt-0"
    >
      {title && <h2 className="text-base font-semibold text-text-primary">{title}</h2>}
      {children}
    </section>
  )
}
