import { Checkbox, CheckboxGroup } from 'react-aria-components'
import type { QuizOption } from '../../services/assessmentService'
import { bySequence } from '../../lib/sequence'
import { optionColumns } from '../management/quiz/paper-layout'
import MathText from '../ui/MathText'
import OptionLetter from './OptionLetter'
import styles from './paper/AttemptPaper.module.css'

interface MultipleChoiceOptionsProps {
  label: string
  options: QuizOption[]
  value: string[]
  disabled: boolean
  onChange: (optionIds: string[]) => void
}

// Several answers may be right: the same paper layout as a single answer, with square letter boxes to tick.
function MultipleChoiceOptions({ label, options, value, disabled, onChange }: MultipleChoiceOptionsProps) {
  const ordered = bySequence(options)
  return (
    <CheckboxGroup aria-label={label} value={value} onChange={onChange} isDisabled={disabled}
      className={styles.options} data-columns={optionColumns(ordered.map(option => ({ text: option.optionText })))}>
      {ordered.map((option, optionIndex) => (
        <Checkbox key={option.id} value={option.id} className={styles.choice}>
          <OptionLetter index={optionIndex} shape="square" />
          <span className="min-w-0 flex-1"><MathText>{option.optionText}</MathText></span>
        </Checkbox>
      ))}
    </CheckboxGroup>
  )
}

export default MultipleChoiceOptions
