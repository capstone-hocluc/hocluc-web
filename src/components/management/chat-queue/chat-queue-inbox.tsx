import type { ChatManagementConversation, ChatStatus } from '../../../types/chat'
import Button from '../../console/button'
import { chatStatusDot } from '../../console/chat-format'
import ChatFilterTabs from '../../console/chat/chat-filter-tabs'
import ChatListRow from '../../console/chat/chat-list-row'
import ChatListSkeleton from '../../console/chat/chat-list-skeleton'
import { SearchInput } from '../../console/filter-toolbar'
import Notice from '../../console/notice'
import SelectField from '../../console/select-field'
import Status from '../../console/status'
import { QUEUE_STATUS_LABELS, type QueueTab } from './chat-queue-labels'

const TABS: { id: QueueTab; label: string; dot?: string }[] = [
  { id: 'all', label: 'Tất cả' },
  ...(Object.keys(QUEUE_STATUS_LABELS) as ChatStatus[]).map((id) => ({
    id,
    label: id === 'RESOLVED' ? 'Hoàn thành' : QUEUE_STATUS_LABELS[id],
    dot: chatStatusDot[id],
  })),
]

/** The left column of the mentor queue: the requests, filtered by words, state and subject. */
export default function ChatQueueInbox({
  search, onSearch, tab, onTab, subject, onSubject, subjects,
  rows, loading, error, onRetry, hasMore, onLoadMore, selectedId, onSelect,
}: {
  search: string
  onSearch: (value: string) => void
  tab: QueueTab
  onTab: (value: QueueTab) => void
  subject: string
  onSubject: (value: string) => void
  subjects: { id: string; name: string }[]
  rows: ChatManagementConversation[]
  loading: boolean
  error: string
  onRetry: () => void
  hasMore: boolean
  onLoadMore: () => void
  selectedId?: string
  onSelect: (id: string) => void
}) {
  return (
    <section
      aria-label="Hàng đợi Hỏi Mentor"
      className={`min-h-0 min-w-0 flex-col border-card-border md:flex md:border-r ${selectedId ? 'hidden' : 'flex'}`}
    >
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-text-primary">Yêu cầu hỗ trợ</h2>
          <SelectField
            ariaLabel="Môn học"
            className="w-44"
            value={subject}
            onChange={onSubject}
            options={[
              { id: '', label: 'Tất cả môn học' },
              ...subjects.map((item) => ({ id: String(item.id), label: item.name })),
            ]}
          />
        </div>
        <SearchInput
          value={search}
          onChange={onSearch}
          placeholder="Tìm tiêu đề hoặc học viên"
          ariaLabel="Tìm yêu cầu"
          className="h-11 sm:max-w-none"
        />
        <ChatFilterTabs label="Lọc theo trạng thái" tabs={TABS} value={tab} onChange={onTab} />
      </div>

      <div className="min-h-0 flex-1 app-scroll overflow-y-auto px-2 pb-2" aria-busy={loading}>
        {error && (
          <div className="p-2">
            <Notice tone="danger">
              {error}
              <Button size="sm" appearance="ghost" onClick={onRetry}>Thử lại</Button>
            </Notice>
          </div>
        )}
        {rows.map((item) => (
          <ChatListRow
            key={item.id}
            name={item.student.displayName}
            updatedAt={item.updatedAt}
            line={item.title}
            status={item.status}
            statusLabel={QUEUE_STATUS_LABELS[item.status]}
            active={selectedId === item.id}
            onSelect={() => onSelect(item.id)}
            trailing={
              item.mentor ? (
                <span className="max-w-28 shrink-0 truncate text-sm text-text-tertiary">{item.mentor.displayName}</span>
              ) : (
                item.status !== 'RESOLVED' && <Status tone="warning" className="shrink-0">Chưa phân công</Status>
              )
            }
          />
        ))}
        {loading && rows.length === 0 && <ChatListSkeleton label="Đang tải yêu cầu" />}
        {!loading && !error && rows.length === 0 && (
          <p className="px-4 py-12 text-center text-sm text-text-tertiary">Không có yêu cầu phù hợp.</p>
        )}
        {hasMore && (
          <div className="p-2">
            <Button appearance="outline" size="sm" className="w-full" disabled={loading} onClick={onLoadMore}>
              {loading ? 'Đang tải…' : 'Tải thêm yêu cầu'}
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}
