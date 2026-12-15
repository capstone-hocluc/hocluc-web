import type { ExamPaper } from '../../ai-assistant/exam-format'
import QuizPassageRow from './QuizPassageRow'
import QuizQuestionCell from './QuizQuestionCell'
import { quizRows } from './quiz-question-rows'
import QuizSolutionCell from './QuizSolutionCell'

/**
 * Every question of the quiz read top to bottom: the question, its options with the right one marked, then its
 * explanation, with parts as headings between them. Numbers match the A4 sheet.
 */
export default function QuizQuestionTable({ paper }: { paper: ExamPaper }) {
  return (
    <ul aria-label="Câu hỏi và lời giải" className="m-0 list-none divide-y divide-card-border overflow-hidden rounded-xl border border-card-border bg-card-background p-0 text-[15px] leading-7">
      {quizRows(paper).map((row) => {
        if (row.kind === 'part') {
          return <li key={row.key} className="bg-background-gray-secondary px-5 py-2 text-sm font-semibold text-text-primary">{row.heading}</li>
        }
        if (row.kind === 'passage') return <li key={row.key} className="px-5 py-3"><QuizPassageRow group={row.group} numbers={row.numbers} /></li>
        return (
          <li key={row.key} aria-label={`Câu ${row.number}`} className="flex flex-col gap-2 px-5 py-4">
            <QuizQuestionCell question={row.question} number={row.number} />
            <QuizSolutionCell question={row.question} />
          </li>
        )
      })}
    </ul>
  )
}
