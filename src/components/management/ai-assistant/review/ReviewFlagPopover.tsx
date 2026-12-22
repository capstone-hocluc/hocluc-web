import { useMemo } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '../../../ui/Popover'
import type { ReviewMarkAnchor } from '../use-sheet-review-marks'
import ReviewComment from './ReviewComment'
import type { ReviewFix } from './use-review-queue'

/** The comment a review mark on the sheet opens, beside the mark: what the check said, a box to say more, "Duyệt". */
export default function ReviewFlagPopover({
  anchor,
  number,
  reasons,
  fix,
  onClose,
  onApprove,
}: {
  /** The mark that was clicked. */
  anchor: ReviewMarkAnchor
  number: number
  reasons: readonly string[]
  fix: ReviewFix
  onClose: () => void
  onApprove: (note: string) => void
}) {
  const virtualRef = useMemo(() => ({ current: anchor }), [anchor])
  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor virtualRef={virtualRef} />
      <PopoverContent side="right" align="start" className="w-80 overflow-hidden p-0" aria-label={`Nhận xét câu ${number}`}>
        <ReviewComment className="rounded-none border-0" number={number} reasons={reasons} fix={fix} onApprove={onApprove} />
      </PopoverContent>
    </Popover>
  )
}
