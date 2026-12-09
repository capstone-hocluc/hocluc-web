import ChatFilterTabs from '../console/chat/chat-filter-tabs'
import ChatListRow from '../console/chat/chat-list-row'
import ChatListSkeleton from '../console/chat/chat-list-skeleton'
import ChatUnreadBadge from '../console/chat/chat-unread-badge'
import { SearchInput } from '../console/filter-toolbar'
import type { ChatButton, ChatListRowData } from './chat-kit'

/**
 * The left pane of the chat inbox: the words to look for, the state pills, then one row per conversation and the
 * way to the next page. On a phone it gives way to the open conversation.
 */
export default function ChatInboxList({
  title,
  wrapTabs = false,
  tabs,
  tab,
  onTab,
  query,
  onQuery,
  rows,
  loading,
  emptyLabel,
  hasMore,
  onLoadMore,
  onSelect,
  conversationId,
  Button,
}: {
  title: string
  /** Let the state pills wrap instead of scrolling sideways, for a list too narrow to show them all. */
  wrapTabs?: boolean
  tabs: { id: string; label: string; dot?: string }[]
  tab: string
  onTab: (value: string) => void
  query: string
  onQuery: (value: string) => void
  rows: ChatListRowData[]
  loading: boolean
  emptyLabel: string
  hasMore: boolean
  onLoadMore: () => void
  onSelect: (id: string) => void
  conversationId?: string
  Button: ChatButton
}) {
  return (
    <aside
      aria-label="Danh sách hội thoại"
      className={`flex min-h-0 flex-col border-r border-card-border ${conversationId ? 'hidden md:flex' : 'flex'}`}
    >
      <div className="space-y-3 p-4">
        <h2 className="text-lg font-semibold text-text-primary">{title}</h2>
        <SearchInput
          value={query}
          onChange={onQuery}
          placeholder="Tìm hội thoại"
          className="h-11 sm:max-w-none"
        />
        <ChatFilterTabs label="Lọc hội thoại" wrap={wrapTabs} tabs={tabs} value={tab} onChange={onTab} />
      </div>
      <div className="min-h-0 flex-1 app-scroll overflow-y-auto px-2 pb-2">
        {loading && rows.length === 0 && <ChatListSkeleton label="Đang tải hội thoại" />}
        {!loading && rows.length === 0 && (
          <p className="p-5 text-sm text-text-tertiary">{emptyLabel}</p>
        )}
        {rows.map((row) => (
          <ChatListRow
            key={row.id}
            name={row.name}
            avatar={row.avatar}
            updatedAt={row.updatedAt}
            line={row.line}
            status={row.status}
            statusLabel={row.statusLabel}
            active={row.id === conversationId}
            onSelect={() => onSelect(row.id)}
            trailing={row.unread > 0 ? <ChatUnreadBadge count={row.unread} /> : undefined}
          />
        ))}
        {hasMore && (
          <div className="p-4">
            <Button appearance="outline" disabled={loading} onClick={onLoadMore}>
              Tải thêm hội thoại
            </Button>
          </div>
        )}
      </div>
    </aside>
  )
}
