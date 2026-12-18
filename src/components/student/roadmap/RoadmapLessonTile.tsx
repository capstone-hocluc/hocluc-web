import Button from '../../ui/Button'
import type { RoadmapLessonItem } from '../../../services/roadmapService'
import { LESSON_STATE_LABELS } from '../../../lib/roadmapFormat'
import type { CourseStudyLesson } from '../../../services/courseService'
import { roadmapLessonAction } from '../../../lib/roadmapLessonAction'

export default function RoadmapLessonTile({ lesson, study, index, onOpenLesson, onOpenQuiz }: {
  lesson: RoadmapLessonItem
  study?: CourseStudyLesson
  index: number
  onOpenLesson: (courseId: string, lessonId: string) => void
  onOpenQuiz: (quizId: string) => void
}) {
  const completed = lesson.state === 'COMPLETED'
  const weak = lesson.state === 'PRIORITY_WEAK'
  const action = roadmapLessonAction(lesson, study)
  const tone = completed ? 'border-success/25 bg-success/8' : weak ? 'border-warning/35 bg-warning/10' : 'border-primary/20 bg-primary/5'
  return <article className={`flex min-w-0 flex-col gap-3 rounded-2xl border p-4 ${tone}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${completed ? 'bg-success/15 text-success' : weak ? 'bg-warning/15 text-warning' : 'bg-surface-brand text-primary-text'}`}>Bài {index + 1}</span>
      <span className="text-xs font-semibold text-text-secondary">{LESSON_STATE_LABELS[lesson.state]}</span>
    </div>
    <div className="min-w-0 flex-1 space-y-1">
      <h3 className="break-words text-base font-bold text-text-heading">{lesson.title}</h3>
      <p className="text-xs text-text-secondary">{[lesson.contentSectionTitle, lesson.chapterTitle].filter(Boolean).join(' · ')}</p>
      {lesson.fromGift && <p className="text-xs text-text-secondary">Khóa tặng kèm</p>}
    </div>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" shape="pill" appearance={weak ? 'fill' : 'outline'} className={weak ? undefined : 'border-line-card bg-surface text-text-heading hover:border-primary/40 hover:bg-surface-brand'} onClick={() => action.quizId ? onOpenQuiz(action.quizId) : onOpenLesson(lesson.courseId, lesson.lessonId)}>{action.label}</Button>
    </div>
  </article>
}
