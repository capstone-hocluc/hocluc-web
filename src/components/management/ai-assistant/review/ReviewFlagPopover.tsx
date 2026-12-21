import { useMemo } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '../../../ui/Popover'
import ReviewComment from './ReviewComment'

/** The comment a review mark on the sheet opens, beside the mark: what the check said, a box to say more, "Duyệt". */
export default function ReviewFlagPopover({
  anchor,
  number,
  reasons,
  running,
  onClose,
  onApprove,
}: {
  /** The mark that was clicked. */
  anchor: HTMLElement
  number: number
  reasons: readonly string[]
  running: boolean
  onClose: () => void
  onApprove: (note: string) => void
}) {
  const virtualRef = useMemo(() => ({ current: anchor }), [anchor])
  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor virtualRef={virtualRef} />
      <PopoverContent side="right" align="start" className="w-80 overflow-hidden p-0" aria-label={`Nhận xét câu ${number}`}>
        <ReviewComment className="rounded-none border-0" title={`Câu ${number} · Cần duyệt`} reasons={reasons} running={running} onApprove={onApprove} />
      </PopoverContent>
    </Popover>
  )
}
