import ConfirmDialog from '../../ui/ConfirmDialog'
import { CREDIT_UNIT } from '../../../lib/credits'

interface InsufficientCreditsDialogProps {
  amount: number
  onClose: () => void
  onBuy: () => void
}

export default function InsufficientCreditsDialog({ amount, onClose, onBuy }: InsufficientCreditsDialogProps) {
  return (
    <ConfirmDialog
      title="Không đủ Star"
      description={
        <>
          Bạn cần có ít nhất{' '}
          <strong className="credit-amount">
            {amount} {CREDIT_UNIT}
          </strong>{' '}
          cho buổi học này. Hãy mua thêm gói Star để tiếp tục.
        </>
      }
      cancelLabel="Đóng"
      confirmLabel="Mua gói Star"
      onCancel={onClose}
      onConfirm={onBuy}
    />
  )
}
