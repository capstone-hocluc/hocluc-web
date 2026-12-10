import { useState } from 'react'
import type { CourseType } from '../../../services/courseAdminService'
import Card from '../../console/card'
import { BookOpen } from '../../console/icons'
import { courseImageSrc } from './course-image-src'
import { courseKindName } from './course-labels'
import { formatVnd } from './crud-format'
import { formatExamDate } from './exam-year-labels'

interface CoursePreviewFields {
  courseType: CourseType
  title: string
  shortIntroduction: string
  description: string
  imageUrl: string
  price: number
  categoryName: string | null
  labelName: string | null
  startDate: string
  endDate: string
}

export default function CourseCardPreview({ course }: { course: CoursePreviewFields }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const src = courseImageSrc(course.imageUrl)
  const failed = src !== null && src === failedSrc
  const introduction = course.shortIntroduction.trim() || course.description.trim()

  return (
    <Card padding="md" className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-text-primary">Xem trước</h2>
      <div className="flex min-w-0 gap-3">
        <div className="relative grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-background-gray-secondary text-text-tertiary">
          <BookOpen size={20} aria-hidden="true" />
          {src && (
            <img
              key={src}
              src={src}
              alt=""
              hidden={failed}
              onLoad={() => setFailedSrc(null)}
              onError={() => setFailedSrc(src)}
              className="absolute inset-0 size-full object-cover"
            />
          )}
        </div>
        <div className="min-w-0 text-sm">
          <p className="line-clamp-2 font-semibold break-words text-text-primary">
            {course.title.trim() || 'Tên khóa học'}
          </p>
          <p className="mt-1 line-clamp-2 break-words text-text-secondary">
            {courseKindName(course)}
            {course.categoryName && ` · ${course.categoryName}`}
          </p>
        </div>
      </div>
      {failed && (
        <p role="status" className="text-sm text-text-secondary">
          Chưa xem trước được ảnh này. Kiểm tra lại địa chỉ.
        </p>
      )}
      {introduction && (
        <p className="line-clamp-2 text-sm break-words text-text-secondary">{introduction}</p>
      )}
      {course.courseType === 'MAIN' && course.startDate && course.endDate && (
        <p className="text-sm text-text-secondary">
          {formatExamDate(course.startDate)} – {formatExamDate(course.endDate)}
        </p>
      )}
      <p className="text-sm font-semibold text-text-primary">
        {course.price > 0 ? formatVnd(course.price) : 'Miễn phí'}
      </p>
    </Card>
  )
}
