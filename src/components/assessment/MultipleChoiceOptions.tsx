import { CheckboxGroup } from 'react-aria-components'
import type { QuizOption } from '../../services/assessmentService'
import { bySequence } from '../../lib/sequence'
import { Checkbox } from '../tailgrids/core/checkbox'
import MathText from '../ui/MathText'
import OptionLetter from './OptionLetter'

interface MultipleChoiceOptionsProps {
  label: string
  options: QuizOption[]
  value: string[]
  disabled: boolean
  onChange: (optionIds: string[]) => void
}

// The same tiles as a single-answer question, but the checkbox stays visible: it is what tells
// the student that several options may be ticked.
const optionClass =
  'flex w-full min-h-14 gap-3.5 rounded-xl border border-line px-4 py-3 text-base font-bold text-text-heading hover:border-primary-bright hover:bg-surface-brand data-[selected=true]:border-primary data-[selected=true]:bg-surface-brand data-[selected=true]:font-semibold data-[focus-visible=true]:outline-3 data-[focus-visible=true]:outline-focus-ring data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-75'

function MultipleChoiceOptions({ label, options, value, disabled, onChange }: MultipleChoiceOptionsProps) {
  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-text-secondary">Chọn tất cả đáp án đúng.</p>
      <CheckboxGroup aria-label={label} value={value} onChange={onChange} isDisabled={disabled} className="flex flex-col gap-3">
        {bySequence(options).map((option, optionIndex) => (
          <Checkbox key={option.id} value={option.id} size="md" className={optionClass}>
            <OptionLetter index={optionIndex} checked={value.includes(option.id)} />
            <span className="min-w-0 flex-1"><MathText>{option.optionText}</MathText></span>
          </Checkbox>
        ))}
      </CheckboxGroup>
    </div>
  )
}

export default MultipleChoiceOptions
