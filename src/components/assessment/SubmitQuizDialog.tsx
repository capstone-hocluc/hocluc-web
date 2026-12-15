import ConfirmDialog from '../ui/ConfirmDialog'

interface SubmitQuizDialogProps {
  /** 1-based numbers of the questions with no answer picked, in paper order. */
  unansweredNumbers: number[]
  totalQuestions: number
  submitting: boolean
  onCancel: () => void
  onConfirm: () => void
}

const LISTED = 10

function SubmitQuizDialog({
  unansweredNumbers,
  totalQuestions,
  submitting,
  onCancel,
  onConfirm,
}: SubmitQuizDialogProps) {
  const missing = unansweredNumbers.length
  const listed = unansweredNumbers.slice(0, LISTED).join(', ') + (missing > LISTED ? ', …' : '')
  return (
    <ConfirmDialog
      title="Nộp bài kiểm tra?"
      description={missing > 0
        ? <>Bạn còn <strong className="text-text-heading">{missing}/{totalQuestions} câu chưa làm</strong> (câu {listed}). Câu chưa làm được tính là sai. Sau khi nộp bài, bạn không thể thay đổi đáp án.</>
        : `Bạn đã trả lời đủ ${totalQuestions}/${totalQuestions} câu. Sau khi nộp bài, bạn không thể thay đổi đáp án.`}
      cancelLabel={missing > 0 ? 'Làm tiếp' : 'Tiếp tục làm bài'}
      confirmLabel="Nộp bài"
      busyLabel="Đang nộp bài..."
      variant="danger"
      busy={submitting}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  )
}

export default SubmitQuizDialog
