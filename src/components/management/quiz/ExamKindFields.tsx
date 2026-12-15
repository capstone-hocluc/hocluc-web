import type { ReactNode } from 'react'
import { usePageResource } from '../../../hooks/usePageResource'
import { getQuizCourses } from '../../../services/quizCourseService'
import Button from '../../console/button'
import DropdownField from '../../console/dropdown-field'
import { RadioGroup, RadioGroupItem } from '../../ui/RadioGroup'
import type { AssessmentType } from './exam-settings'

const KINDS: { type: AssessmentType; label: string; note: string }[] = [
  { type: 'EXAM', label: 'Thi thử', note: 'Dành cho học viên của khóa học được chọn, hoặc mở miễn phí cho mọi người.' },
  { type: 'PLACEMENT', label: 'Đánh giá đầu vào', note: 'Miễn phí cho mọi học sinh. Lần thi chính thức đầu tiên dùng để đánh giá năng lực.' },
]

/** What an exam is, a mock exam of a course or a free placement test, and the main course it belongs to. */
export default function ExamKindFields({ type, courseId, onTypeChange, onCourseChange, disabled, lessonPlace }: {
  /** Null until the author chooses, in a new exam. */
  type: AssessmentType | null
  courseId: string
  onTypeChange: (type: AssessmentType) => void
  onCourseChange: (courseId: string) => void
  disabled: boolean
  /** A new mock exam may go into one lesson of any course instead: whether it does, and where. */
  lessonPlace?: { inLesson: boolean; onChange: (inLesson: boolean) => void; fields: ReactNode }
}) {
  const courses = usePageResource(() => getQuizCourses('MAIN'), [])
  const coursesFailed = ['error', 'forbidden', 'not-found'].includes(courses.status)
  return (
    <>
      <RadioGroup aria-label="Loại đề" value={type ?? ''} onValueChange={(value) => onTypeChange(value === 'PLACEMENT' ? 'PLACEMENT' : 'EXAM')}
        disabled={disabled} className="grid gap-3 sm:grid-cols-2">
        {KINDS.map((kind) => (
          <RadioGroupItem key={kind.type} value={kind.type} className="items-start">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span>{kind.label}</span>
              <span className="text-xs font-normal text-text-tertiary">{kind.note}</span>
            </span>
          </RadioGroupItem>
        ))}
      </RadioGroup>
      {type === 'EXAM' && lessonPlace && (
        <RadioGroup aria-label="Đặt đề ở" value={lessonPlace.inLesson ? 'LESSON' : 'COURSE'} disabled={disabled}
          onValueChange={(value) => lessonPlace.onChange(value === 'LESSON')} className="grid gap-3 sm:grid-cols-2">
          <RadioGroupItem value="COURSE">Cả khóa học chính</RadioGroupItem>
          <RadioGroupItem value="LESSON">Một bài học</RadioGroupItem>
        </RadioGroup>
      )}
      {type === 'EXAM' && lessonPlace?.inLesson ? lessonPlace.fields : type && (
        <div className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          <span>{type === 'PLACEMENT' ? 'Khóa học chính (không bắt buộc)' : 'Khóa học chính'}</span>
          <DropdownField ariaLabel="Khóa học chính" placeholder="Chọn khóa học chính"
            options={(courses.data ?? []).map((course) => ({ id: course.id, label: course.title }))}
            value={courseId || null} onChange={(value) => onCourseChange(value ?? '')}
            isSearchable isLoading={courses.status === 'loading'} isError={coursesFailed}
            errorMessage={courses.errorMessage || 'Không thể tải danh sách khóa học chính.'}
            emptyMessage="Không tìm thấy khóa học chính." mobileTouchTargets isDisabled={disabled} />
          {coursesFailed && (
            <span className="flex flex-wrap items-center gap-2 text-xs font-normal text-badge-error-text" role="alert">
              Không tải được danh sách khóa học chính.
              <Button appearance="ghost" size="sm" onClick={courses.reload}>Thử tải lại</Button>
            </span>
          )}
        </div>
      )}
    </>
  )
}
