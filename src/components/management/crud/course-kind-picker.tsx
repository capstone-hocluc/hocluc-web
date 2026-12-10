import { BookOpen, Layers3 } from '../../console/icons'
import Notice from '../../console/notice'
import type { CourseType } from '../../../services/courseAdminService'
import type { CourseLabel } from '../../../services/courseLabelService'
import { COURSE_TYPE_LABELS } from './course-labels'

const WAYS: Record<CourseType, { icon: typeof BookOpen; points: string[] }> = {
  MAIN: {
    icon: Layers3,
    points: [
      'Ôn cho một hoặc nhiều đợt thi, có ngày bắt đầu và kết thúc',
      'Gồm các giai đoạn và khóa lẻ',
      'Học cả 5 môn',
    ],
  },
  SECTION: {
    icon: BookOpen,
    points: [
      'Một môn, hoặc tổng hợp nhiều môn',
      'Mua là học, học vĩnh viễn',
      'Có thể đưa vào lộ trình',
    ],
  },
}

// The first choice of a new course: its kind sets how it is sold, and with that the rest of the form.
export default function CourseKindPicker({
  labels,
  onPick,
}: {
  labels: CourseLabel[]
  onPick: (label: CourseLabel) => void
}) {
  if (labels.length === 0) {
    return (
      <Notice tone="warning">
        Chưa có loại khóa nào đang dùng. Quản trị viên thêm ở trang Loại khóa.
      </Notice>
    )
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {labels.map((label) => {
        const { icon: Icon, points } = WAYS[label.courseType]
        return (
          <button
            key={label.id}
            type="button"
            onClick={() => onPick(label)}
            className="flex cursor-pointer flex-col gap-4 rounded-xl border border-card-border bg-card-background p-6 text-left transition-colors hover:border-primary hover:bg-background-gray-secondary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="grid size-11 place-items-center rounded-lg bg-background-gray-secondary text-primary">
              <Icon size={22} aria-hidden="true" />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-lg font-semibold text-text-primary">{label.name}</span>
              <span className="text-sm text-text-tertiary">
                {COURSE_TYPE_LABELS[label.courseType]}
              </span>
            </span>
            <ul className="flex flex-col gap-1.5 text-sm text-text-secondary">
              {points.map((point) => (
                <li key={point} className="flex gap-2">
                  <span aria-hidden="true">•</span>
                  {point}
                </li>
              ))}
            </ul>
          </button>
        )
      })}
    </div>
  )
}
