import { useState } from 'react'
import Button from '../../../console/button'
import { fieldControlClass } from '../../../console/form-field'
import { AlertTriangle } from '../../../console/icons'
import { cn } from '../../../../lib/cn'

export const FALLBACK_REVIEW_REASON = 'Trợ lý chưa kiểm chắc câu này, thầy cô xem lại trước khi dùng.'

/**
 * What the check said about a question, as a comment on it. "Duyệt" accepts the comment and has the assistant rewrite
 * the question by it, together with what the teacher typed in the box, if anything.
 */
export default function ReviewComment({
  title = 'Cần duyệt',
  className,
  reasons,
  running,
  onApprove,
}: {
  title?: string
  className?: string
  reasons: readonly string[]
  /** The assistant is busy with a run: it takes the request once that ends. */
  running: boolean
  /** `note`: the teacher's own words on what to change; empty when there are none. */
  onApprove: (note: string) => void
}) {
  const [note, setNote] = useState('')
  const shown = reasons.length > 0 ? reasons : [FALLBACK_REVIEW_REASON]
  const approve = () => {
    if (!running) onApprove(note.trim())
  }
  return (
    <section
      aria-label="Nhận xét của AI"
      className={cn('flex flex-col gap-3 rounded-xl border border-warning/40 bg-badge-warning-bg/60 p-3.5 text-sm', className)}
    >
      <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-badge-warning-text">
        <AlertTriangle size={15} aria-hidden className="shrink-0" />
        {title}
      </h3>
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-text-primary">
        {shown.map((reason) => (
          <li key={reason} className="break-words">
            {reason}
          </li>
        ))}
      </ul>
      <textarea
        aria-label="Yêu cầu sửa"
        className={cn(fieldControlClass, 'h-auto min-h-16 resize-y px-3 py-2')}
        rows={2}
        maxLength={1000}
        value={note}
        placeholder="Muốn sửa gì thì ghi ở đây"
        onChange={(event) => setNote(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            approve()
          }
        }}
      />
      <div>
        <Button size="sm" onClick={approve} disabled={running} title={running ? 'Trợ lý đang chạy' : undefined}>
          Duyệt
        </Button>
      </div>
    </section>
  )
}
