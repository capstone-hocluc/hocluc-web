import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import Button from '../../../console/button'
import { fieldControlClass } from '../../../console/form-field'
import { AlertTriangle } from '../../../console/icons'
import { cn } from '../../../../lib/cn'
import type { ReviewFix } from './use-review-queue'

export const FALLBACK_REVIEW_REASON = 'Trợ lý chưa kiểm chắc câu này, thầy cô xem lại trước khi dùng.'

/**
 * What the check said about a question, as a comment on it. "Duyệt" accepts the comment and has the assistant rewrite
 * the question by it, together with what the teacher typed in the box, if anything. While the assistant is busy the
 * request waits: the comment then shows it, to change or take back.
 */
export default function ReviewComment({
  number,
  className,
  reasons,
  patternPicker,
  fix,
  onApprove,
}: {
  /** Named in the title where nothing around the comment says which question it is about. */
  number?: number
  className?: string
  reasons: readonly string[]
  /** The closest patterns to pick, for a question held back by its pattern; hidden while its fix waits. */
  patternPicker?: ReactNode
  fix: ReviewFix
  /** `note`: the teacher's own words on what to change; empty when there are none. */
  onApprove: (note: string) => void
}) {
  const [changing, setChanging] = useState(false)
  const waits = fix.queued !== null
  const editing = waits && changing
  const setEditing = useEffectEvent((value: boolean) => fix.onEditing(value))
  useEffect(() => {
    if (!editing) return
    setEditing(true)
    return () => setEditing(false)
  }, [editing])

  const label = waits ? 'Chờ AI sửa' : 'Cần duyệt'
  const shown = reasons.length > 0 ? reasons : [FALLBACK_REVIEW_REASON]
  return (
    <section
      aria-label="Nhận xét của AI"
      className={cn('flex flex-col gap-3 rounded-xl border border-warning/40 bg-badge-warning-bg/60 p-3.5 text-sm', className)}
    >
      <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-badge-warning-text">
        <AlertTriangle size={15} aria-hidden className="shrink-0" />
        {number === undefined ? label : `Câu ${number} · ${label}`}
      </h3>
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-text-primary">
        {shown.map((reason) => (
          <li key={reason} className="break-words">
            {reason}
          </li>
        ))}
      </ul>
      {!waits && patternPicker}
      {waits && !editing ? (
        <>
          {fix.queued && <p className="m-0 whitespace-pre-wrap break-words text-text-primary">Ghi chú: {fix.queued}</p>}
          <div className="flex flex-wrap gap-2">
            {fix.held && (
              <Button size="sm" onClick={fix.onSend}>
                Gửi
              </Button>
            )}
            <Button size="sm" appearance="outline" onClick={() => setChanging(true)}>
              Sửa lại
            </Button>
            <Button size="sm" appearance="ghost" onClick={fix.onWithdraw}>
              Bỏ
            </Button>
          </div>
        </>
      ) : (
        <NoteBox
          fix={fix}
          onApprove={(note) => {
            setChanging(false)
            onApprove(note)
          }}
        />
      )}
    </section>
  )
}

function NoteBox({ fix, onApprove }: { fix: ReviewFix; onApprove: (note: string) => void }) {
  const [note, setNote] = useState(fix.typedNote)
  const approve = () => onApprove(note.trim())
  return (
    <>
      <textarea
        aria-label="Yêu cầu sửa"
        className={cn(fieldControlClass, 'h-auto min-h-16 resize-y px-3 py-2')}
        rows={2}
        maxLength={1000}
        value={note}
        placeholder="Muốn sửa gì thì ghi ở đây"
        onChange={(event) => {
          setNote(event.target.value)
          fix.onNoteChange(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            approve()
          }
        }}
      />
      <div>
        <Button size="sm" onClick={approve}>
          Duyệt
        </Button>
      </div>
    </>
  )
}
