import Button from '../../../console/button'
import Notice from '../../../console/notice'

/** The fixes waiting for the assistant, over the sheet; those that will not go by themselves can be sent from here. */
export default function ReviewQueueNotice({
  numbers,
  held,
  onShow,
  onSend,
}: {
  /** The numbers of the questions, in the order their fixes go. */
  numbers: readonly number[]
  held: boolean
  /** Absent when none of the questions is in the exam any more. */
  onShow?: () => void
  onSend: () => void
}) {
  const names = `câu ${numbers.join(', ')}`
  return (
    <div className="sticky top-0 z-20 mx-auto max-w-[794px] px-4 pt-3 print:hidden">
      <Notice tone={held ? 'warning' : 'info'} aria-label="Câu chờ AI sửa">
        <span className="min-w-0 flex-1">{held ? `Chưa gửi AI sửa ${names}.` : `Chờ AI sửa ${names}.`}</span>
        {onShow && (
          <Button size="sm" appearance="outline" onClick={onShow}>
            Xem
          </Button>
        )}
        {held && (
          <Button size="sm" onClick={onSend}>
            Gửi
          </Button>
        )}
      </Notice>
    </div>
  )
}
