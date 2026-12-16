import { RadioGroup, RadioGroupItem } from '../../../ui/RadioGroup'
import { SAVE_USES, type SaveUse } from './save-exam'

/** "Dùng cho": the uses the viewer may save the exam for, one card each. */
export default function SaveUseChoice({ uses, value, onChange, disabled }: {
  uses: readonly SaveUse[]
  value: SaveUse
  onChange: (use: SaveUse) => void
  disabled: boolean
}) {
  const shown = SAVE_USES.filter((use) => uses.includes(use.id))
  return (
    <div className="flex flex-col gap-2 text-sm font-medium text-text-primary">
      <span>Dùng cho</span>
      <RadioGroup
        aria-label="Dùng cho"
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          const use = shown.find((item) => item.id === next)
          if (use) onChange(use.id)
        }}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {shown.map((use) => (
          <RadioGroupItem key={use.id} value={use.id} className="items-start px-3">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span>{use.label}</span>
              <span className="text-xs font-normal text-text-tertiary">{use.note}</span>
            </span>
          </RadioGroupItem>
        ))}
      </RadioGroup>
    </div>
  )
}
