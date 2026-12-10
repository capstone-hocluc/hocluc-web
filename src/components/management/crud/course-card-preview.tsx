import type { CourseType } from '../../../services/courseAdminService'
import { courseKindName } from './course-labels'
import { formatVnd } from './crud-format'
import { formatExamDate } from './exam-year-labels'

interface CoursePreviewFields {
  courseType: CourseType
  title: string
  shortIntroduction: string
  description: string
  price: number
  categoryName: string | null
  labelName: string | null
  startDate: string
  endDate: string
}

/** The text of the course card as students will see it, under the cover tile, updated as the form is filled. */
export default function CourseCardPreview({ course }: { course: CoursePreviewFields }) {
  const introduction = course.shortIntroduction.trim() || course.description.trim()
  return (
    <div aria-label="Xem trước thẻ khóa học" className="flex flex-col gap-1 text-sm">
      <p className="line-clamp-2 font-semibold break-words text-text-primary">
        {course.title.trim() || 'Tên khóa học'}
      </p>
      <p className="line-clamp-1 break-words text-text-secondary">
        {courseKindName(course)}
        {course.categoryName && ` · ${course.categoryName}`}
      </p>
      {introduction && (
        <p className="line-clamp-2 break-words text-text-secondary">{introduction}</p>
      )}
      {course.courseType === 'MAIN' && course.startDate && course.endDate && (
        <p className="text-text-secondary">
          {formatExamDate(course.startDate)} – {formatExamDate(course.endDate)}
        </p>
      )}
      <p className="font-semibold text-text-primary">
        {course.price > 0 ? formatVnd(course.price) : 'Miễn phí'}
      </p>
    </div>
  )
}
