import type { ReactNode } from 'react'
import MathText from '../../ui/MathText'
import { optionColumns } from '../quiz/paper-layout'
import '../quiz/quiz-paper.css'

export interface QuestionPaperContent {
  number: number | null
  passage: string | null
  passageImageUrl: string | null
  text: string
  imageUrl: string | null
  options: { label: string; text: string }[]
}

/** One question as the printed paper shows it: its passage, the numbered stem, a picture and the options. */
export default function QuestionPaperView({ question, figure }: { question: QuestionPaperContent; figure?: ReactNode }) {
  return (
    <article className="quiz-paper w-full! p-8! shadow-none! rounded-lg border border-card-border" aria-label="Câu hỏi">
      {question.passage && (
        <div className="quiz-paper-passage whitespace-pre-wrap">
          <MathText>{question.passage}</MathText>
          {question.passageImageUrl && <img src={question.passageImageUrl} alt="Hình của ngữ liệu" loading="lazy" />}
        </div>
      )}
      <div className="quiz-paper-question">
        <p className="quiz-paper-stem whitespace-pre-wrap">
          {question.number != null && <strong>Câu {question.number}: </strong>}
          <MathText>{question.text}</MathText>
        </p>
        {question.imageUrl && <img src={question.imageUrl} alt={`Hình của câu ${question.number ?? ''}`.trim()} loading="lazy" />}
        {figure}
        {question.options.length > 0 && (
          <ol className="quiz-paper-options" data-columns={optionColumns(question.options)}>
            {question.options.map((option) => (
              <li key={option.label}>
                <strong>{option.label}.</strong> <MathText>{option.text}</MathText>
              </li>
            ))}
          </ol>
        )}
      </div>
    </article>
  )
}
