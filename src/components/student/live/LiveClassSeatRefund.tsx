import StatusBadge from '../../ui/StatusBadge'
import type { ConsoleLiveClass } from '../../../services/liveClassService'

/** A class the teacher did not come to gives every seat its Star back on its own. */
export default function LiveClassSeatRefund({ liveClass }: { liveClass: ConsoleLiveClass }) {
  const seat = liveClass.seat
  const returned = seat?.state === 'RELEASED' || (seat?.state == null && Boolean(liveClass.refunded))

  if (!seat || !returned) return null

  return <StatusBadge tone="success" size="sm">Star đã được trả lại</StatusBadge>
}
