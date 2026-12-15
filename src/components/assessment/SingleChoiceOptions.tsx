import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'
import type { QuizOption } from '../../services/assessmentService'
import { bySequence } from '../../lib/sequence'
import { optionColumns } from '../management/quiz/paper-layout'
import MathText from '../ui/MathText'
import OptionLetter from './OptionLetter'
import styles from './paper/AttemptPaper.module.css'

interface SingleChoiceOptionsProps {
  label: string
  options: QuizOption[]
  value: string | null
  disabled: boolean
  onChange: (optionId: string) => void
}

// One answer of several, laid out as on the printed paper (four, two or one to a line). Radix gives the arrow keys,
// roving focus and aria-checked; the picked option shows as a filled letter bubble.
function SingleChoiceOptions({ label, options, value, disabled, onChange }: SingleChoiceOptionsProps) {
  const ordered = bySequence(options)
  return (
    <RadioGroupPrimitive.Root aria-label={label} value={value ?? ''} onValueChange={onChange} disabled={disabled}
      className={styles.options} data-columns={optionColumns(ordered.map(option => ({ text: option.optionText })))}>
      {ordered.map((option, optionIndex) => (
        <RadioGroupPrimitive.Item key={option.id} value={option.id} className={styles.choice}>
          <OptionLetter index={optionIndex} />
          <span className="min-w-0 flex-1"><MathText>{option.optionText}</MathText></span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  )
}

export default SingleChoiceOptions
