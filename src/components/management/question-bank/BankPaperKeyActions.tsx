import type { BankSource } from '../../../services/questionBankService'
import { FileCheck2, MoreHorizontal, RefreshCw } from '../../console/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../tailgrids/core/dropdown'

export default function BankPaperKeyActions({ source, onKey, onReread }: {
  source: BankSource
  onKey: () => void
  onReread: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={'Thao tác khác với ' + source.title}
        className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-icon-tertiary hover:bg-background-gray-primary hover:text-icon-primary focus-visible:ring-4 focus-visible:ring-input-primary-focus-border/20"
      >
        <MoreHorizontal size={18} />
      </DropdownMenuTrigger>
      <DropdownMenuContent placement="bottom end" className="min-w-48 p-1.5">
        <DropdownMenuItem className="cursor-pointer px-3 py-2" onAction={onKey}>
          <FileCheck2 size={16} />
          Nạp đáp án
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer px-3 py-2"
          isDisabled={!(source.hasExamFile ?? source.retryable)}
          onAction={onReread}
        >
          <RefreshCw size={16} />
          Đọc lại đề
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
