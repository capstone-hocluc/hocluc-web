import Button from '../../../console/button'
import { AlertTriangle, Sparkles } from '../../../console/icons'

export const FALLBACK_REVIEW_REASON = 'Trợ lý chưa kiểm chắc câu này, thầy cô xem lại trước khi dùng.'

/**
 * What the check said about a question, as a comment on it; "Để AI sửa" accepts the comment and asks the assistant to
 * rewrite the question by it.
 */
export default function ReviewComment({
  reasons,
  running,
  onAskFix,
}: {
  reasons: readonly string[]
  /** The assistant is busy with a run: it takes the request once that ends. */
  running: boolean
  onAskFix: () => void
}) {
  const shown = reasons.length > 0 ? reasons : [FALLBACK_REVIEW_REASON]
  return (
    <section
      aria-label="Nhận xét của AI"
      className="flex flex-col gap-3 rounded-xl border border-warning/40 bg-badge-warning-bg/60 p-3.5 text-sm"
    >
      <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-badge-warning-text">
        <AlertTriangle size={15} aria-hidden className="shrink-0" />
        Cần duyệt
      </h3>
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-text-primary">
        {shown.map((reason) => (
          <li key={reason} className="break-words">
            {reason}
          </li>
        ))}
      </ul>
      <div>
        <Button size="sm" onClick={onAskFix} disabled={running} title={running ? 'Trợ lý đang chạy' : undefined}>
          <Sparkles size={14} aria-hidden />
          Để AI sửa
        </Button>
      </div>
    </section>
  )
}
