import { Check } from '../../console/icons'

interface Gap {
  /** The save request field, as the backend names it. */
  field: string
  label: string
}

interface Props {
  gaps: Gap[]
  /** Opens the step that holds a missing field. */
  onOpen: (gap: Gap) => void
}

// What the course still lacks before it can be sent for review. A draft saves without any of it.
export default function CourseReadyChecklist({ gaps, onOpen }: Props) {
  return (
    <section aria-labelledby="course-ready-title" className="flex flex-col gap-3">
      <h2 id="course-ready-title" className="text-sm font-semibold text-text-primary">
        {gaps.length > 0 ? `Cần trước khi gửi duyệt (${gaps.length})` : 'Đủ thông tin để gửi duyệt'}
      </h2>
      {gaps.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {gaps.map((gap) => (
            <li key={gap.field}>
              <button
                type="button"
                onClick={() => onOpen(gap)}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-2 py-1.5 text-left text-sm text-text-secondary hover:bg-background-gray-secondary hover:text-text-primary"
              >
                <span aria-hidden="true" className="size-4 shrink-0 rounded-full border-2 border-badge-warning-text" />
                <span className="first-letter:uppercase">{gap.label}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 text-sm text-badge-success-text">
          <Check size={16} aria-hidden="true" />
          Lưu xong thì thêm chương và bài ở tab Nội dung.
        </p>
      )}
    </section>
  )
}
