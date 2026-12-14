interface OutcomeCourseHeaderButtonProps {
  courseId: string
  courseTitle: string
  shortTitle: string
  onSelect: (courseId: string) => void
}

/** Clickable course column header in the all-courses heatmap. */
export default function OutcomeCourseHeaderButton({ courseId, courseTitle, shortTitle, onSelect }: OutcomeCourseHeaderButtonProps) {
  return (
    <th scope="col" className="h-20 w-44 min-w-44 max-w-44 border-b border-l border-card-border bg-background-gray-secondary p-0 align-middle first:border-l-0">
      <button
        type="button"
        title={courseTitle}
        onClick={() => onSelect(courseId)}
        className="flex h-20 w-full cursor-pointer items-center px-3 text-left transition-colors hover:bg-surface-brand focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span className="line-clamp-2 text-sm leading-snug font-semibold text-text-primary">{shortTitle}</span>
      </button>
    </th>
  )
}
