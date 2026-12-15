import type { BankQuestionDetail } from '../../../services/questionBankService'
import { Plus, X } from '../../console/icons'
import MathText from '../../ui/MathText'
import { CHOICE_TYPES, type QuestionDraft } from '../question/question-draft'
import QuestionTextEditor from '../question/question-text-editor'
import { optionColumns } from '../quiz/paper-layout'
import '../quiz/quiz-paper.css'
import './bank-question-editor.css'

interface Props {
  question: BankQuestionDetail | null
  draft: QuestionDraft
  onChange: (update: Partial<QuestionDraft>) => void
  readOnly: boolean
  busy: boolean
}

export default function BankQuestionPaper({ question, draft, onChange, readOnly, busy }: Props) {
  const disabled = readOnly || busy
  const isChoice = CHOICE_TYPES.includes(draft.questionType)
  const number = question?.sourceNumber ?? 1

  function markCorrect(optionIndex: number) {
    onChange({
      options: draft.options.map((option, index) => ({
        ...option,
        correct: draft.questionType === 'SINGLE_CHOICE'
          ? index === optionIndex
          : index === optionIndex ? !option.correct : option.correct,
      })),
    })
  }

  return (
    <article className="quiz-paper bank-editor-paper" aria-label="Câu hỏi">
      {(question?.passage || question?.passageImageUrl) && (
        <div className="quiz-paper-passage">
          {question.passage && <MathText>{question.passage}</MathText>}
          {question.passageImageUrl && <img src={question.passageImageUrl} alt="Hình của ngữ liệu" />}
        </div>
      )}
      <div className="quiz-paper-question">
        <div className="quiz-paper-stem bank-paper-line">
          <strong>Câu {number}:</strong>
          <QuestionTextEditor
            variant="paper"
            ariaLabel="Nội dung câu hỏi"
            value={draft.questionText}
            onValueChange={(questionText) => onChange({ questionText })}
            placeholder="Nhập nội dung câu hỏi"
            disabled={disabled}
          />
        </div>
        {question?.imageUrl && <img src={question.imageUrl} alt={`Hình của câu ${number}`} />}
        {isChoice && (
          <div className="bank-paper-choices">
            <ol className="quiz-paper-options" data-columns={optionColumns(draft.options)}>
              {draft.options.map((option, optionIndex) => {
                const letter = String.fromCharCode(65 + optionIndex)
                return (
                  <li key={letter} className="bank-paper-line bank-paper-option">
                    <button
                      type="button"
                      className="bank-paper-letter"
                      aria-label={`Đánh dấu lựa chọn ${letter} là đáp án đúng`}
                      aria-pressed={option.correct}
                      disabled={disabled}
                      onClick={() => markCorrect(optionIndex)}
                    >
                      {letter}.
                    </button>
                    <QuestionTextEditor
                      variant="paper"
                      multiline={false}
                      ariaLabel={`Lựa chọn ${letter}`}
                      value={option.text}
                      onValueChange={(text) => onChange({
                        options: draft.options.map((item, index) => index === optionIndex ? { ...item, text } : item),
                      })}
                      disabled={disabled}
                    />
                    {!readOnly && draft.options.length > 2 && (
                      <button
                        type="button"
                        className="bank-paper-option-action"
                        aria-label={`Bỏ lựa chọn ${letter}`}
                        disabled={busy}
                        onClick={() => onChange({ options: draft.options.filter((_, index) => index !== optionIndex) })}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </li>
                )
              })}
            </ol>
            {!readOnly && draft.options.length < 8 && (
              <button
                type="button"
                className="bank-paper-option-action"
                aria-label="Thêm lựa chọn"
                title="Thêm lựa chọn"
                disabled={busy}
                onClick={() => onChange({ options: [...draft.options, { text: '', correct: false }] })}
              >
                <Plus size={14} />
              </button>
            )}
          </div>
        )}
      </div>
      {(!readOnly || draft.explanation) && (
        <section className="bank-paper-solution" aria-label="Lời giải">
          <h3>Lời giải</h3>
          <QuestionTextEditor
            variant="paper"
            ariaLabel="Lời giải"
            value={draft.explanation}
            onValueChange={(explanation) => onChange({ explanation })}
            placeholder="Nhập lời giải"
            disabled={disabled}
          />
        </section>
      )}
    </article>
  )
}
