import Button from '../../console/button'
import DropdownField from '../../console/dropdown-field'
import type { useQuizTarget } from './use-quiz-target'

/** One retryable load inside the dialog: its message and a retry button. */
function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs font-normal text-badge-error-text" role="alert">
      {message}
      <Button appearance="ghost" size="sm" onClick={onRetry}>Thử lại</Button>
    </span>
  )
}

/** Where a new quiz or exam goes: a course, then a chapter and, unless it is a chapter quiz, a lesson. */
export default function QuizTargetFields({ target, disabled, invalid, onChange }: {
  target: ReturnType<typeof useQuizTarget>
  disabled: boolean
  invalid: boolean
  /** Any of the three changed. */
  onChange: () => void
}) {
  return (
    <>
      <div className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
        <span>Khóa học</span>
        <DropdownField ariaLabel="Khóa học" placeholder="Chọn khóa học" options={target.course.options} value={target.course.id || null}
          isSearchable isLoading={target.course.loading} isError={target.course.failed} errorMessage={target.course.error}
          emptyMessage="Không có khóa học khả dụng." mobileTouchTargets isDisabled={disabled} isInvalid={invalid}
          onChange={(value) => { target.chooseCourse(value); onChange() }} />
        {target.course.failed && <LoadError message={target.course.error} onRetry={target.course.reload} />}
      </div>
      <div className={target.needsLesson ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4'}>
        <div className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          <span>Chương</span>
          <DropdownField ariaLabel="Chương" placeholder="Chọn chương" options={target.chapter.options} value={target.chapter.id || null}
            isSearchable isLoading={target.chapter.loading} isError={target.chapter.failed} errorMessage={target.chapter.error}
            emptyMessage="Khóa học chưa có chương." mobileTouchTargets isDisabled={!target.course.id || disabled}
            isInvalid={invalid} onChange={(value) => { target.chooseChapter(value); onChange() }} />
          {target.chapter.failed && <LoadError message={target.chapter.error} onRetry={target.chapter.reload} />}
        </div>
        {target.needsLesson && (
          <div className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
            <span>Bài học</span>
            <DropdownField ariaLabel="Bài học" placeholder="Chọn bài học" options={target.lesson.options} value={target.lesson.id || null}
              isSearchable isLoading={target.lesson.loading} isError={target.lesson.failed} errorMessage={target.lesson.error}
              emptyMessage="Chương chưa có bài học." mobileTouchTargets isDisabled={!target.chapter.id || disabled}
              isInvalid={invalid} onChange={(value) => { target.chooseLesson(value); onChange() }} />
            {target.lesson.failed && <LoadError message={target.lesson.error} onRetry={target.lesson.reload} />}
          </div>
        )}
      </div>
    </>
  )
}
