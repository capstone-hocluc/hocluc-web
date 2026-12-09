import { Video } from '../../console/icons'
import Button from '../../ui/Button'
import ConfirmDialog from '../../ui/ConfirmDialog'
import { CREDIT_UNIT } from '../../../lib/credits'
import { useLiveClassJoin } from '../../../hooks/useLiveClassJoin'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import InsufficientCreditsDialog from './InsufficientCreditsDialog'

interface LiveClassJoinButtonProps {
  liveClass: ConsoleLiveClass
  size?: 'sm' | 'md'
  shape?: 'default' | 'pill'
  showIcon?: boolean
  onJoined?: () => void
}

/** Entering a class that is live now: free on a seat the student holds, at walkInPrice otherwise. */
export default function LiveClassJoinButton({
  liveClass,
  size = 'sm',
  shape = 'default',
  showIcon = false,
  onJoined,
}: LiveClassJoinButtonProps) {
  const join = useLiveClassJoin(liveClass, onJoined)

  if (!join.visible) return null

  return (
    <>
      <div className="flex flex-col items-start gap-1.5">
        <Button size={size} shape={shape} disabled={join.busy} onClick={join.handleJoinClick}>
          {showIcon && <Video aria-hidden="true" />}
          {join.busy ? 'Đang vào lớp…' : join.label}
        </Button>
        {join.error && (
          <p className="text-sm text-danger" role="alert">
            {join.error}
          </p>
        )}
      </div>

      {join.confirmOpen && (
        <ConfirmDialog
          title="Vào lớp ngay?"
          description={
            <>
              Bạn chưa đặt chỗ cho buổi <strong>{liveClass.title}</strong>. Vào lớp sẽ tạm giữ{' '}
              <strong className="credit-amount">
                {join.price} {CREDIT_UNIT}
              </strong>{' '}
              và chỉ bị trừ khi buổi học thật sự diễn ra.
            </>
          }
          cancelLabel="Hủy"
          confirmLabel={`Vào lớp · ${join.price} ${CREDIT_UNIT}`}
          busyLabel="Đang vào lớp…"
          busy={join.busy}
          onCancel={() => join.setConfirmOpen(false)}
          onConfirm={() => void join.executeJoin()}
        />
      )}

      {join.insufficientOpen && (
        <InsufficientCreditsDialog
          amount={join.price}
          onClose={() => join.setInsufficientOpen(false)}
          onBuy={join.goToBuyCredits}
        />
      )}
    </>
  )
}
