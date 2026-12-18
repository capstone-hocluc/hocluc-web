import { RadioGroup, RadioGroupItem } from '../../../ui/RadioGroup'
import { SAVE_USES, type SaveUse } from './save-exam'

/** "Dùng cho": the uses the viewer may save the exam for, in one short row; each use's note shows on hover. */
export default function SaveUseChoice({ uses, value, onChange, disabled }: {
  uses: readonly SaveUse[]
  value: SaveUse
  onChange: (use: SaveUse) => void
  disabled: boolean
}) {
  const shown = SAVE_USES.filter((use) => uses.includes(use.id))
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium text-text-primary">
      <span>Dùng cho</span>
      <RadioGroup
        aria-label="Dùng cho"
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          const use = shown.find((item) => item.id === next)
          if (use) onChange(use.id)
        }}
        className="flex flex-1 flex-row flex-wrap gap-2"
      >
        {shown.map((use) => (
          <RadioGroupItem key={use.id} value={use.id} title={use.note} className="gap-2 rounded-lg px-3 py-1.5">
            {use.label}
          </RadioGroupItem>
        ))}
      </RadioGroup>
    </div>
  )
}
