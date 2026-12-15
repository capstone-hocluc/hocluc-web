import type { ReactNode } from 'react'
import type { ChatManagementConversation } from '../../../types/chat'
import { Skeleton } from '../../tailgrids/core/skeleton'
import Button from '../../console/button'
import { chatClock, chatDay } from '../../console/chat-format'
import ChatThreadHeader from '../../console/chat/chat-thread-header'
import { ChatAvatar } from '../../console/chat-presentation'
import Notice from '../../console/notice'
import Status from '../../console/status'
import { QUEUE_STATUS_LABELS } from './chat-queue-labels'

function formatUpdatedAt(value: string) {
  const day = chatDay(value)
  return day ? `${chatClock(value)} · ${day}` : 'Chưa có thông tin'
}

const FIELDS = ['Học viên', 'Môn học', 'Mentor phụ trách', 'Cập nhật lần cuối']

/**
 * The right side of the mentor queue: who asked, about what, and who is in charge. Staff see these facts only;
 * the messages stay between the student and the mentor.
 */
export default function ChatQueueDetail({ selectedId, current, loading, error, onRetry, canAssign, assigning, onAssign, onBack }: {
  selectedId?: string
  current: ChatManagementConversation | null
  loading: boolean
  error: string
  onRetry: () => void
  canAssign: boolean
  assigning: boolean
  onAssign: () => void
  onBack: () => void
}) {
  const values: ReactNode[] = current
    ? [
        current.student.displayName,
        current.subjectName || 'Chưa có thông tin',
        current.mentor ? (
          <span className="flex min-w-0 items-center gap-2">
            <ChatAvatar name={current.mentor.displayName} small />
            <span className="truncate">{current.mentor.displayName}</span>
          </span>
        ) : (
          <Status tone={current.status === 'RESOLVED' ? 'neutral' : 'warning'}>Chưa phân công</Status>
        ),
        formatUpdatedAt(current.updatedAt),
      ]
    : []

  return (
    <section
      aria-label="Thông tin yêu cầu"
      className={`min-h-0 min-w-0 flex-col md:flex ${selectedId ? 'flex' : 'hidden'}`}
    >
      {!selectedId ? (
        <p className="m-auto p-8 text-center text-text-tertiary">Chọn yêu cầu để xem trạng thái và Mentor phụ trách.</p>
      ) : (
        <>
          <ChatThreadHeader
            name={current?.student.displayName}
            title={current?.title || 'Đang tải…'}
            status={current?.status}
            statusLabel={current ? QUEUE_STATUS_LABELS[current.status] : undefined}
            backLabel="Quay lại hàng đợi"
            onBack={onBack}
          >
            {current && canAssign && current.status !== 'RESOLVED' && (
              <Button size="sm" disabled={assigning} onClick={onAssign}>
                {current.mentor ? 'Đổi Mentor' : 'Phân công Mentor'}
              </Button>
            )}
          </ChatThreadHeader>

          <div className="min-h-0 flex-1 app-scroll overflow-y-auto px-4 py-2 sm:px-5">
            {error && (
              <div className="py-3">
                <Notice tone="danger">
                  {error}
                  <Button size="sm" appearance="ghost" onClick={onRetry}>Thử lại</Button>
                </Notice>
              </div>
            )}
            {(current || loading) && (
              <dl
                className="max-w-2xl divide-y divide-card-border"
                {...(current ? {} : { role: 'status', 'aria-label': 'Đang tải thông tin' })}
              >
                {FIELDS.map((label, index) => (
                  <div key={label} className="flex min-h-14 items-center gap-4 py-3">
                    <dt className="w-40 shrink-0 text-sm text-text-tertiary">{label}</dt>
                    <dd className="min-w-0 flex-1 text-sm font-medium break-words text-text-primary">
                      {current ? values[index] : <Skeleton className="h-3.5 w-40" />}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {current && (
              <p className="max-w-2xl border-t border-card-border py-4 text-sm text-text-tertiary">
                Nội dung hội thoại chỉ dành cho học viên và Mentor phụ trách.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
