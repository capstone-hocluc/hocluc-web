import { cn } from '../../../lib/cn'
import type { QuizAreaChoice } from '../../../services/quizLabelService'
import { ChevronDown } from '../../console/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../tailgrids/core/dropdown'
import { CHECKING_AREA, UNKNOWN_AREA, type AreaTag } from './question-area'

const CHIP = 'flex max-w-full min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs'

/**
 * A question's area in the list beside the sheet: its name, which opens the areas to choose from; "Chưa rõ lĩnh vực"
 * in orange when nobody has chosen one; muted "Đang xác định" while the AI looks - a pick still wins over the AI, so
 * that opens the same menu (the job may be waiting for a worker).
 */
export default function QuestionAreaMenu({ number, tag, choices, disabled, onPick }: {
  number: number
  tag: AreaTag
  choices: QuizAreaChoice[]
  disabled: boolean
  onPick: (areaId: string) => void
}) {
  const unknown = tag.kind === 'unknown'
  const checking = tag.kind === 'checking'
  const name = tag.kind === 'area' ? tag.name : unknown ? UNKNOWN_AREA : CHECKING_AREA
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        isDisabled={disabled}
        aria-label={`Lĩnh vực của câu ${number}: ${name}`}
        className={cn(
          CHIP,
          'cursor-pointer border-0 font-medium transition-colors focus-visible:ring-2 focus-visible:ring-input-primary-focus-border disabled:cursor-default disabled:opacity-60',
          unknown && 'bg-badge-warning-background text-badge-warning-text',
          checking && 'bg-transparent text-text-tertiary hover:text-text-secondary',
          !unknown && !checking && 'bg-background-gray-secondary text-text-secondary hover:text-text-primary',
        )}
      >
        <span className="truncate">{name}</span>
        <ChevronDown size={12} aria-hidden className="shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent placement="bottom end" className="min-w-44 p-1.5">
        {choices.map(choice => (
          <DropdownMenuItem key={choice.id} id={choice.id} className="cursor-pointer px-3 py-2" onAction={() => onPick(choice.id)}>
            {choice.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
