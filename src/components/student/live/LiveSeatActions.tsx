import Button from '../../ui/Button'
import ConfirmDialog from '../../ui/ConfirmDialog'
import StatusBadge from '../../ui/StatusBadge'
import { CREDIT_UNIT } from '../../../lib/credits'
import {
  canCancelLiveBooking,
  formatClockAndDayMonth,
  holdsLiveSeat,
  liveRoomOpensClock,
} from '../../../lib/liveScheduleFormat'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import InsufficientCreditsDialog from './InsufficientCreditsDialog'
import { useLiveClassRules } from './useLiveClassRules'
import { useLiveSeatBooking } from './useLiveSeatBooking'

const DEFAULT_OPEN_BEFORE_MINUTES = 15

interface LiveSeatActionsProps {
  liveClass: ConsoleLiveClass
  size?: 'sm' | 'md'
  shape?: 'default' | 'pill'
  onChanged?: () => void
}

/** A scheduled class: book a seat, or give up the one the student holds before the deadline. */
export default function LiveSeatActions({
  liveClass,
  size = 'sm',
  shape = 'default',
  onChanged,
}: LiveSeatActionsProps) {
  const rules = useLiveClassRules()
  const booking = useLiveSeatBooking(liveClass, onChanged)
  const held = holdsLiveSeat(liveClass)
  const price = liveClass.bookPrice ?? rules?.bookPrice ?? 0
  const deadline = liveClass.cancelBookingUntil ? formatClockAndDayMonth(liveClass.cancelBookingUntil) : null

  if (!held && !liveClass.bookingOpen) {
    const opensAt = liveRoomOpensClock(
      liveClass.startTime,
      rules?.openBeforeMinutes ?? DEFAULT_OPEN_BEFORE_MINUTES
    )
    return <p className="text-sm text-text-secondary">Mở lớp lúc {opensAt}</p>
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {held ? (
          <>
            <StatusBadge tone="primary" size="sm">Đã đặt chỗ</StatusBadge>
            {canCancelLiveBooking(liveClass) && (
              <Button
                size={size}
                shape={shape}
                variant="danger"
                appearance="outline"
                disabled={booking.busy}
                onClick={() => booking.setDialog('cancel')}
              >
                Hủy đặt chỗ
              </Button>
            )}
          </>
        ) : (
          <Button size={size} shape={shape} disabled={booking.busy} onClick={() => booking.setDialog('book')}>
            Đặt chỗ · {price} {CREDIT_UNIT}
          </Button>
        )}
      </div>

      {booking.error && (
        <p className="text-sm text-danger" role="alert">
          {booking.error}
        </p>
      )}

      {booking.dialog === 'book' && (
        <ConfirmDialog
          title="Đặt chỗ buổi học?"
          description={
            <>
              Đặt chỗ buổi <strong>{liveClass.title}</strong> tạm giữ{' '}
              <strong className="credit-amount">
                {price} {CREDIT_UNIT}
              </strong>{' '}
              và chỉ bị trừ khi buổi học thật sự diễn ra.
              {deadline ? ` Bạn có thể hủy đến ${deadline}.` : ''}
            </>
          }
          cancelLabel="Hủy"
          confirmLabel={`Đặt chỗ · ${price} ${CREDIT_UNIT}`}
          busyLabel="Đang đặt chỗ…"
          busy={booking.busy}
          onCancel={() => booking.setDialog(null)}
          onConfirm={() => void booking.book()}
        />
      )}

      {booking.dialog === 'cancel' && (
        <ConfirmDialog
          title="Hủy đặt chỗ?"
          variant="danger"
          description={
            <>
              Chỗ của bạn trong buổi <strong>{liveClass.title}</strong> sẽ bị bỏ và{' '}
              <strong className="credit-amount">
                {price} {CREDIT_UNIT}
              </strong>{' '}
              tạm giữ được trả lại ngay.
            </>
          }
          cancelLabel="Giữ chỗ"
          confirmLabel="Hủy đặt chỗ"
          busyLabel="Đang hủy…"
          busy={booking.busy}
          onCancel={() => booking.setDialog(null)}
          onConfirm={() => void booking.cancel()}
        />
      )}

      {booking.insufficientOpen && (
        <InsufficientCreditsDialog
          amount={price}
          onClose={() => booking.setInsufficientOpen(false)}
          onBuy={booking.goToBuyCredits}
        />
      )}
    </div>
  )
}
