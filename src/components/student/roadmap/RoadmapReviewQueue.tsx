import Button from '../../ui/Button'
import { formatForgettingRisk } from '../../../lib/roadmapFormat'
import type { RoadmapReviewItem } from '../../../services/roadmapService'

export default function RoadmapReviewQueue({ items, onOpenLesson, onOpenQuiz }: {
  items: RoadmapReviewItem[]
  onOpenLesson: (courseId: string, lessonId: string) => void
  onOpenQuiz: (quizId: string) => void
}) {
  return <ul className="divide-y divide-line">
    {items.map(item => {
      const canReview = Boolean(item.quizId || (item.courseId && item.lessonId))
      const review = () => {
        if (item.quizId) onOpenQuiz(item.quizId)
        else if (item.courseId && item.lessonId) onOpenLesson(item.courseId, item.lessonId)
      }
      return <li key={item.skillCode} className="space-y-1.5 py-3 first:pt-1 last:pb-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <strong className="text-sm text-text-heading">{item.skillNameVi}</strong>
            {item.categoryName && <p className="text-xs text-text-secondary">{item.categoryName}</p>}
          </div>
          <span className="rounded-full bg-[#e3f2ff] px-2.5 py-1 text-xs font-semibold text-[#24699c]">{formatForgettingRisk(item.forgettingRisk)}</span>
        </div>
        {item.reason && <p className="text-xs text-text-secondary">{item.reason}</p>}
        {canReview && <Button size="sm" shape="pill" appearance="outline" onClick={review}>Ôn ngay</Button>}
      </li>
    })}
  </ul>
}
