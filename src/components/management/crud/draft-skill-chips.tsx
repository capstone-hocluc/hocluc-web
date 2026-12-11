import { cn } from '../../../lib/cn'
import type { SuggestedSkill } from '../../../services/courseContentImportService'
import { Plus, X } from '../../console/icons'
import { Badge } from '../../tailgrids/core/badge'
import { RECORD_KIND } from '../master-data/record-kind-colors'
import { toggledSkill } from './course-content-draft'

/**
 * The skills of an outcome or a lesson, as status badges in the label set's colour for skills: picked ones coloured with
 * an × to drop them, the AI's other suggestions grey with a + to pick them, and for a lesson its main skill led by
 * "Chính".
 */
export default function DraftSkillChips({
  picked,
  suggested,
  disabled,
  withMain = false,
  onChange,
}: {
  picked: string[]
  suggested: SuggestedSkill[] | undefined
  disabled?: boolean
  /** A lesson's first pick is its main skill; an outcome has none. */
  withMain?: boolean
  onChange: (picked: string[]) => void
}) {
  const offered = suggested ?? []
  const extra = picked.filter((code) => !offered.some((skill) => skill.code === code))
  if (offered.length === 0 && extra.length === 0) return null
  const chips = [
    ...offered.map((skill) => ({ code: skill.code, name: skill.name })),
    ...extra.map((code) => ({ code, name: null })),
  ]
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Nhãn kỹ năng">
      {chips.map((chip) => {
        const on = picked.includes(chip.code)
        const main = withMain && on && picked[0] === chip.code
        return (
          <li key={chip.code}>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={on}
              aria-label={on ? `Bỏ nhãn ${chip.name ?? chip.code}` : `Thêm nhãn ${chip.name ?? chip.code}`}
              title={chip.code}
              onClick={() => onChange(toggledSkill(picked, offered, chip.code))}
              className="rounded-lg transition hover:opacity-80 disabled:opacity-60 [&_svg]:size-3.5"
            >
              <Badge
                color={on ? RECORD_KIND.skills.badge : 'gray'}
                size="md"
                className={cn(
                  'w-fit gap-1.5 rounded-lg py-1 pr-2 pl-2.5 text-[13px] leading-5 font-semibold',
                  !on && 'font-medium text-text-tertiary'
                )}
              >
                <span>
                  {main && 'Chính · '}
                  {chip.name ?? chip.code}
                </span>
                {on ? <X aria-hidden /> : <Plus aria-hidden />}
              </Badge>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
