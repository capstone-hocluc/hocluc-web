import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import { ListTree } from '../../console/icons'
import type { useBankLabelAll } from './use-bank-label-all'

interface Props {
  labelAll: ReturnType<typeof useBankLabelAll>
  /** The subject filter's id, when one is chosen. */
  subject?: string
  subjectName?: string
  disabled: boolean
}

/** Has Jev label every question without a label, of the chosen subject or of all, after saying what it costs. */
export default function BankLabelAllButton({ labelAll, subject, subjectName, disabled }: Props) {
  return (
    <>
      <Button
        size="sm"
        appearance="outline"
        disabled={disabled || labelAll.running || labelAll.busy}
        onClick={labelAll.ask}
      >
        <ListTree size={16} />
        {labelAll.running ? 'Jev đang gán nhãn...' : 'Gán nhãn câu chưa có nhãn'}
      </Button>
      {labelAll.asking && (
        <ConfirmDialog
          title={
            subjectName ? `Gán nhãn câu môn ${subjectName}?` : 'Gán nhãn mọi câu chưa có nhãn?'
          }
          description="Jev gán nhãn từng câu chưa có nhãn, việc này tốn token và chạy nền. Danh sách tự cập nhật khi xong."
          cancelLabel="Hủy"
          confirmLabel="Gán nhãn"
          busy={labelAll.busy}
          busyLabel="Đang xếp hàng..."
          onCancel={labelAll.cancel}
          onConfirm={() => void labelAll.confirm(subject)}
        />
      )}
    </>
  )
}
