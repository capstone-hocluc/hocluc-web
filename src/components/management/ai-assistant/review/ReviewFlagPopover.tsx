import { useMemo } from 'react'
import Button from '../../../console/button'
import { Popover, PopoverAnchor, PopoverContent } from '../../../ui/Popover'
import ReviewComment from './ReviewComment'

/**
 * The comment a review mark on the sheet opens, beside the mark: what the check said, "Để AI sửa", and the question
 * in full.
 */
export default function ReviewFlagPopover({
  anchor,
  number,
  reasons,
  running,
  onClose,
  onAskFix,
  onOpenQuestion,
}: {
  /** The mark that was clicked. */
  anchor: HTMLElement
  number: number
  reasons: readonly string[]
  running: boolean
  onClose: () => void
  onAskFix: () => void
  onOpenQuestion: () => void
}) {
  const virtualRef = useMemo(() => ({ current: anchor }), [anchor])
  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor virtualRef={virtualRef} />
      <PopoverContent
        side="right"
        align="start"
        className="flex w-80 flex-col gap-2 p-2"
        aria-label={`Nhận xét câu ${number}`}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
          <span className="text-sm font-semibold text-text-primary">Câu {number}</span>
          <Button size="sm" appearance="ghost" onClick={onOpenQuestion}>
            Xem câu
          </Button>
        </div>
        <ReviewComment reasons={reasons} running={running} onAskFix={onAskFix} />
      </PopoverContent>
    </Popover>
  )
}
