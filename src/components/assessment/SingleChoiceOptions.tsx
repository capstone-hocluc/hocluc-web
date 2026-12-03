import type { QuizOption } from '../../services/assessmentService'
import { bySequence } from '../../lib/sequence'
import { RadioGroup, RadioGroupItem } from '../ui/RadioGroup'
import MathText from '../ui/MathText'
import OptionLetter from './OptionLetter'

interface SingleChoiceOptionsProps {
  label: string
  options: QuizOption[]
  value: string | null
  disabled: boolean
  onChange: (optionId: string) => void
}

// Answer rows: outlined options with a lettered badge. The built-in radio dot of RadioGroupItem
// is hidden; the checked state is carried by the blue tile and the filled letter badge.
const optionClass =
  'min-h-14 gap-3.5 rounded-xl border border-line px-4 py-3 text-base font-bold text-text-heading [&>span:first-child]:hidden  hover:border-primary-bright hover:bg-surface-brand data-[state=checked]:border-primary data-[state=checked]:bg-surface-brand data-[state=checked]:font-semibold focus-visible:outline-3 focus-visible:outline-focus-ring'

function SingleChoiceOptions({ label, options, value, disabled, onChange }: SingleChoiceOptionsProps) {
  return (
    <RadioGroup aria-label={label} value={value ?? ''} onValueChange={onChange} disabled={disabled} className="gap-3">
      {bySequence(options).map((option, optionIndex) => (
        <RadioGroupItem key={option.id} value={option.id} className={optionClass}>
          <OptionLetter index={optionIndex} checked={option.id === value} />
          <span className="min-w-0 flex-1"><MathText>{option.optionText}</MathText></span>
        </RadioGroupItem>
      ))}
    </RadioGroup>
  )
}

export default SingleChoiceOptions
