import { memo } from 'react'
import type { QuizQuestion } from '../../../services/assessmentService'
import QuizQuestionCard from '../QuizQuestionCard'
import styles from './AttemptPaper.module.css'

interface PaperQuestionProps {
  question: QuizQuestion
  /** 0-based place on the sheet. */
  index: number
  selectedOptionIds: string[]
  saving: boolean
  saveFailed: boolean
  disabled: boolean
  /** Keeps the question's box, so the navigator can jump to it; null when it goes. */
  register: (questionId: string, element: HTMLDivElement | null) => void
  onFocusIndex: (index: number) => void
  onPick: (question: QuizQuestion, index: number, optionIds: string[]) => void
}

/**
 * One question of the sheet, a jump target of the navigator. Drawn again only when its own answer or save state
 * changes: a long paper full of formulas would otherwise redraw every question on every pick.
 */
const PaperQuestion = memo(function PaperQuestion({ question, index, selectedOptionIds, saving, saveFailed, disabled,
  register, onFocusIndex, onPick }: PaperQuestionProps) {
  return (
    <div className={styles.question} tabIndex={-1} ref={element => register(question.id, element)}
      onFocusCapture={() => onFocusIndex(index)}>
      <QuizQuestionCard question={question} index={index} selectedOptionIds={selectedOptionIds}
        saving={saving} saveFailed={saveFailed} disabled={disabled}
        onChange={optionIds => onPick(question, index, optionIds)} />
    </div>
  )
})

export default PaperQuestion
