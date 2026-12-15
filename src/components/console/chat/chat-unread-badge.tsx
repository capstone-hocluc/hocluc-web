/** How many messages of a conversation the reader has not seen, at the end of its list row. */
export default function ChatUnreadBadge({ count }: { count: number }) {
  return (
    <span
      aria-label={`${count} tin chưa đọc`}
      className="min-w-5 shrink-0 rounded-full bg-button-primary-background px-1.5 py-0.5 text-center text-xs font-medium text-button-primary-text tabular-nums"
    >
      {count}
    </span>
  )
}
