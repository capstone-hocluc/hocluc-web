import Card, { CardTitle } from '../../console/card'
import type { ExamPaper } from '../ai-assistant/exam-format'
import QuestionAreaCell from './QuestionAreaCell'
import { quizRows } from './paper/quiz-question-rows'
import type { QuestionAreas } from './use-question-areas'

/**
 * The area of each question of a placement exam that is read, not edited: a person who may place questions changes it
 * here, and the results already stored follow at once. The A4 sheet and the list below carry no area.
 */
export default function QuizAreaList({ paper, areas }: { paper: ExamPaper; areas: QuestionAreas }) {
  const questions = quizRows(paper).flatMap((row) => (row.kind === 'question' ? [row] : []))
  if (questions.length === 0) return null
  return (
    <Card padding="lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Lĩnh vực của câu hỏi</CardTitle>
        {areas.error && <span role="alert" className="min-w-0 text-xs text-badge-error-text">{areas.error}</span>}
      </div>
      <ul aria-label="Lĩnh vực của từng câu" className="m-0 mt-3 grid list-none gap-x-6 gap-y-1 p-0 md:grid-cols-2">
        {questions.map(({ key, question, number }) => (
          <li key={key} className="flex min-w-0 items-center gap-3">
            <span className="w-14 shrink-0 text-sm font-medium text-text-primary tabular-nums">Câu {number}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-text-tertiary">{question.prompt}</span>
            <QuestionAreaCell areas={areas} number={number} serverId={question.id} />
          </li>
        ))}
      </ul>
    </Card>
  )
}
