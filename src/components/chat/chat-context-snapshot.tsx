import type { ChatContextSnapshot as ChatContextSnapshotData } from '../../types/chat'

/** The problem a question was raised from, folded away until the reader opens it. */
export default function ChatContextSnapshot({ snapshot }: { snapshot: ChatContextSnapshotData }) {
  return (
    <details className="border-b border-card-border p-4 text-sm text-text-primary">
      <summary className="cursor-pointer font-medium">Ngữ cảnh bài toán</summary>
      <p className="mt-2 text-xs text-text-tertiary">
        Nguồn: {snapshot.source} · Nội dung do người gửi cung cấp
      </p>
      {[snapshot.problem, snapshot.solution, snapshot.conversationExcerpt]
        .filter(Boolean)
        .map((text, index) => (
          <p key={index} className="mt-3 whitespace-pre-wrap break-words">
            {text}
          </p>
        ))}
    </details>
  )
}
