import Button from '../../console/button'
import { ChevronDown, FileText } from '../../console/icons'
import { buttonStyles } from '../../tailgrids/core/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../tailgrids/core/dropdown'
import { cn } from '../../../lib/cn'

// Reading a filled workbook is the main action; the blank template waits in the arrow's menu beside it.
export default function ExcelImportButton({
  label,
  disabled,
  onImport,
  onDownloadTemplate,
  className,
}: {
  label: string
  disabled?: boolean
  onImport: () => void
  onDownloadTemplate: () => void
  className?: string
}) {
  return (
    <div className={cn('flex', className)}>
      <Button appearance="outline" disabled={disabled} onClick={onImport} className="rounded-r-none">
        <FileText size={16} />
        {label}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Thêm lựa chọn nhập Excel"
          isDisabled={disabled}
          className={cn(
            buttonStyles({ variant: 'primary', appearance: 'outline', size: 'md' }),
            '-ml-px h-10 cursor-pointer rounded-l-none px-2.5 disabled:cursor-not-allowed disabled:opacity-50'
          )}
        >
          <ChevronDown size={16} />
        </DropdownMenuTrigger>
        <DropdownMenuContent placement="bottom end" className="min-w-44 p-1.5">
          <DropdownMenuItem className="cursor-pointer px-3 py-2" onAction={onDownloadTemplate}>
            Tải file mẫu
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
