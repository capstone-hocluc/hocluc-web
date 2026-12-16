import { COURSE_QUIZ_TYPES, isCourseQuizType } from '../../../../lib/quiz-types'
import DropdownField from '../../../console/dropdown-field'
import Field from '../../../console/form-field'
import SelectField from '../../../console/select-field'
import { Skeleton } from '../../../tailgrids/core/skeleton'
import type { QuizPlace } from './use-quiz-place'

function loadError(status: string, message: string, what: string) {
  if (status === 'forbidden') return `Bạn không có quyền xem ${what}.`
  if (status === 'not-found') return `Không tìm thấy ${what}.`
  return message || `Không thể tải ${what}.`
}

const failed = (status: string) => status === 'error' || status === 'forbidden' || status === 'not-found'

/** The course, chapter and lesson a quiz made from the exam hangs on, and for a course quiz its kind. */
export default function QuizPlaceFields({ place, placement, disabled }: {
  place: QuizPlace
  /** A placement test: its course is optional. */
  placement: boolean
  disabled: boolean
}) {
  const { courses, course, lessons } = place
  return (
    <>
      {!place.courseOnly && (
        <Field label="Loại quiz">
          <SelectField
            ariaLabel="Loại quiz"
            options={COURSE_QUIZ_TYPES}
            value={place.quizType}
            disabled={disabled}
            onChange={(value) => {
              if (isCourseQuizType(value)) place.setQuizType(value)
            }}
          />
        </Field>
      )}
      <Field label={placement ? 'Khóa học (không bắt buộc)' : 'Khóa học'}>
        {courses.status === 'loading' ? (
          <FieldSkeleton what="khóa học" />
        ) : (
          <DropdownField
            ariaLabel="Khóa học"
            placeholder="Chọn khóa học"
            options={(courses.data ?? []).map((item) => ({ id: item.id, label: item.title }))}
            value={place.courseId || null}
            isSearchable
            isError={failed(courses.status)}
            errorMessage={loadError(courses.status, courses.errorMessage, 'danh sách khóa học')}
            emptyMessage="Không có khóa học khả dụng."
            isDisabled={disabled}
            onChange={(value) => place.setCourseId(value ?? '')}
          />
        )}
      </Field>
      {!place.courseOnly && (
        <Field label="Chương">
          {place.courseId && course.status === 'loading' ? (
            <FieldSkeleton what="chương" />
          ) : (
            <DropdownField
              ariaLabel="Chương"
              placeholder="Chọn chương"
              options={place.chapters.map((chapter) => ({ id: chapter.id, label: chapter.title }))}
              value={place.chapterId || null}
              isSearchable
              isError={Boolean(place.courseId) && failed(course.status)}
              errorMessage={loadError(course.status, course.errorMessage, 'chương')}
              emptyMessage="Khóa học chưa có chương."
              isDisabled={!place.courseId || disabled}
              onChange={(value) => place.setChapterId(value ?? '')}
            />
          )}
        </Field>
      )}
      {place.needsLesson && (
        <Field label="Bài học">
          {place.chapterId && lessons.status === 'loading' ? (
            <FieldSkeleton what="bài học" />
          ) : (
            <DropdownField
              ariaLabel="Bài học"
              placeholder="Chọn bài học"
              options={place.lessonOptions.map((lesson) => ({ id: lesson.id, label: lesson.title }))}
              value={place.lessonId || null}
              isSearchable
              isError={Boolean(place.chapterId) && failed(lessons.status)}
              errorMessage={loadError(lessons.status, lessons.errorMessage, 'bài học')}
              emptyMessage="Chương chưa có bài học."
              isDisabled={!place.chapterId || disabled}
              onChange={(value) => place.setLessonId(value ?? '')}
            />
          )}
        </Field>
      )}
    </>
  )
}

/** A select's place while its choices load: the field's own height and width. */
function FieldSkeleton({ what }: { what: string }) {
  return <Skeleton className="h-10 w-full rounded-lg" role="status" aria-label={`Đang tải ${what}`} />
}
