import { CreditAmount } from '../credits/CreditIcon'
import type { ChatConversation } from '../../types/chat'
import { creditStatusLabels } from './chat-status-labels'

/**
 * What only the student needs under their own conversation's title: when the mentor is available, the way to
 * that mentor's profile, and what the question cost in Star.
 */
export default function ChatThreadDetails({
  detail,
  onOpenMentorCard,
}: {
  detail: ChatConversation
  onOpenMentorCard: (mentorId: string) => void
}) {
  const mentorId = detail.mentor?.id ?? detail.assignedMentor?.id
  return (
    <div className="mt-1 space-y-1 text-sm text-text-tertiary">
      <p className="truncate">{detail.mentorAvailability?.label || 'Chưa thiết lập lịch hỗ trợ'}</p>
      {mentorId && (
        <button
          type="button"
          className="block cursor-pointer font-medium text-primary-text underline-offset-2 hover:underline"
          onClick={() => onOpenMentorCard(mentorId)}
        >
          Xem hồ sơ Mentor
        </button>
      )}
      {detail.creditCost ? (
        <p className="inline-flex items-center gap-1">
          <CreditAmount value={detail.creditCost} size={14} />
          {creditStatusLabels[detail.creditStatus ?? 'HELD']}
        </p>
      ) : null}
    </div>
  )
}
