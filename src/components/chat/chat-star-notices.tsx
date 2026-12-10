import { CreditAmount } from '../credits/CreditIcon'
import Notice from '../ui/Notice'

/**
 * The two things a student has to be told about Star before spending any: why a new question is refused, and
 * what one costs, when it is charged and when it comes back.
 */
export default function ChatStarNotice({
  variant,
  reason,
  price,
  balance,
}: {
  variant: 'blocked' | 'price'
  reason?: string
  price?: number
  balance?: number | null
}) {
  if (variant === 'blocked')
    return (
      <Notice tone="warning">
        {reason || 'Bạn cần khóa đã mua còn hiệu lực để gửi yêu cầu. Lịch sử vẫn có thể xem.'}
      </Notice>
    )
  if (!price || price <= 0) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-hover px-4 py-3 text-sm text-text-body">
      <span className="inline-flex items-center gap-1.5">
        Câu hỏi này dùng <CreditAmount value={price} />
        {balance !== undefined && balance !== null && (
          <span className="text-text-muted">· bạn có {balance.toLocaleString('vi-VN')}</span>
        )}
      </span>
      <span className="text-text-muted">
        Chỉ trừ khi mentor trả lời; sau 24 giờ chưa có trả lời sẽ hoàn lại.
      </span>
    </div>
  )
}
