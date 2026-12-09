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
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-tertiary">
      <span className="truncate">{detail.mentorAvailability?.label || 'Chưa thiết lập lịch hỗ trợ'}</span>
      {mentorId && (
        <button
          type="button"
          className="cursor-pointer font-medium text-primary-text underline-offset-2 hover:underline"
          onClick={() => onOpenMentorCard(mentorId)}
        >
          Xem hồ sơ Mentor
        </button>
      )}
      {detail.creditCost ? (
        <span className="inline-flex items-center gap-1">
          <CreditAmount value={detail.creditCost} size={14} />
          Star {creditStatusLabels[detail.creditStatus ?? 'HELD']}
        </span>
      ) : null}
    </p>
  )
}
