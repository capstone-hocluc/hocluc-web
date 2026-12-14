import AppLink from '../../../landing-page/AppLink'
import { BookOpen } from '../../../console/icons'
import { studentRoutes } from '../../../../lib/studentRoutes'
import type { OutcomeReviewLesson } from '../../../../services/outcomeProgressService'

interface ReviewLessonLinkProps {
  lesson: OutcomeReviewLesson
  onOpenLesson: (lessonId: string, courseId?: string) => void
}

/** A review lesson link that navigates through the study flow while keeping a real href. */
export default function ReviewLessonLink({ lesson, onOpenLesson }: ReviewLessonLinkProps) {
  return (
    <AppLink
      href={studentRoutes.lesson(lesson.courseId, lesson.lessonId)}
      onClick={(event) => {
        event.preventDefault()
        onOpenLesson(lesson.lessonId, lesson.courseId)
      }}
      className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full border border-line-card bg-surface px-3 py-1.5 text-sm font-semibold text-primary-text transition-colors hover:bg-surface-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <BookOpen aria-hidden="true" size={15} className="shrink-0" />
      <span className="truncate">{lesson.lessonTitle}</span>
      {lesson.chapterTitle && <span className="hidden shrink-0 text-xs font-medium text-text-body sm:inline">· {lesson.chapterTitle}</span>}
    </AppLink>
  )
}
