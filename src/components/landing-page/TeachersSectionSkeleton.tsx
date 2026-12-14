import type { TeacherShowcaseVariant } from './teacher-showcase-helpers'

export default function TeachersSectionSkeleton({ variant }: { variant: TeacherShowcaseVariant }) {
  if (variant === 1) {
    return (
      <div className="teacher-skeleton-row" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="teacher-skeleton-card is-tall">
            <div className="teacher-skeleton-art" />
            <div className="teacher-skeleton-lines">
              <span className="w-1/3" />
              <span className="w-2/3" />
              <span className="w-full" />
              <span className="w-5/6" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (variant === 2) {
    return (
      <div className="flex flex-col gap-6" aria-hidden="true">
        <div className="mx-auto flex gap-2">
          {Array.from({ length: 5 }, (_, index) => (
            <span key={index} className="teacher-skeleton-pill" />
          ))}
        </div>
        <div className="teacher-grid-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="teacher-skeleton-card">
              <div className="teacher-skeleton-lines">
                <span className="w-1/2" />
                <span className="w-3/4" />
                <span className="w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (variant === 3) {
    return (
      <div className="flex flex-col gap-6" aria-hidden="true">
        <div className="teacher-skeleton-spotlight">
          <div className="teacher-skeleton-art" />
          <div className="teacher-skeleton-lines">
            <span className="w-1/3" />
            <span className="w-2/3" />
            <span className="w-full" />
            <span className="w-5/6" />
            <span className="w-3/4" />
          </div>
        </div>
        <div className="teacher-skeleton-strip">
          {Array.from({ length: 6 }, (_, index) => (
            <span key={index} className="teacher-skeleton-avatar" />
          ))}
        </div>
      </div>
    )
  }

  if (variant === 4) {
    return (
      <div className="teacher-wall-grid" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="teacher-skeleton-wall-item">
            <span className="teacher-skeleton-circle" />
            <span className="teacher-skeleton-line" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="teacher-skeleton-subject-row">
          <div className="teacher-skeleton-lines">
            <span className="w-1/4" />
            <span className="w-3/4" />
            <span className="w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
