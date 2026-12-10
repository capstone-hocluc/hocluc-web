import { ArrowRight, CheckCircle2 } from '../console/icons'
import type { LessonDetail } from '../../services/lessonService'
import Button from '../ui/Button'
import { lessonMeta } from './lesson-outline/lesson-meta'

interface Props {
  lesson: LessonDetail
  completing: boolean
  onMarkComplete: () => void
  onNext: (lessonId: string) => void
}

/** Under the video: the lesson's name, what it is, finishing it and going on. */
export default function LessonVideoDetails({ lesson, completing, onMarkComplete, onNext }: Props) {
  const completed = lesson.progress?.status === 'COMPLETED'
  return (
    <section className="flex flex-col gap-4 border-b border-line-soft pb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="text-2xl leading-tight font-bold break-words text-text-heading max-[640px]:text-xl">
            {lesson.title}
          </h1>
          <span className="text-[15px] text-text-secondary">
            {lessonMeta(lesson.contentType, lesson.durationSeconds)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 max-[640px]:w-full">
          {completed ? (
            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-badge-success-text">
              <CheckCircle2 size={20} />
              Đã hoàn thành
            </span>
          ) : (
            lesson.owned && (
              <Button appearance="outline" onClick={onMarkComplete} disabled={completing}>
                {completing ? 'Đang lưu...' : 'Đánh dấu hoàn thành'}
              </Button>
            )
          )}
          {lesson.nextLessonId && (
            <Button onClick={() => lesson.nextLessonId && onNext(lesson.nextLessonId)}>
              Bài tiếp theo
              <ArrowRight size={16} />
            </Button>
          )}
        </div>
      </div>
      {lesson.progress?.chapterCompleted && (
        <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-badge-success-text">
          <CheckCircle2 size={18} />
          Chương đã hoàn thành
        </span>
      )}
      {lesson.description && (
        <p className="m-0 max-w-[75ch] text-base leading-[1.7] text-text-body">
          {lesson.description}
        </p>
      )}
    </section>
  )
}
