import Button from '../button'
import { IconAction } from '../icon-action'
import { Eye, Trash2 } from '../icons'
import Status from '../status'
import { formatFileSize } from '../../../lib/teacher-documents'
import type { TeacherDocument } from '../../../services/teacherDocumentService'

interface TeacherDocumentRowProps {
  document: TeacherDocument
  onView: (document: TeacherDocument) => void
  onDelete?: (document: TeacherDocument) => void
  disabled?: boolean
}

export default function TeacherDocumentRow({
  document,
  onView,
  onDelete,
  disabled = false,
}: TeacherDocumentRowProps) {
  const details = [
    document.issuer,
    document.issuedYear ? `Năm ${document.issuedYear}` : null,
    document.fileName,
    formatFileSize(document.fileSize),
  ].filter(Boolean)

  return (
    <li className="flex flex-col justify-between gap-3 rounded-xl border border-card-border bg-card-background px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Status tone="neutral">{document.typeName}</Status>
          <p className="truncate text-sm font-semibold text-text-primary">{document.title}</p>
        </div>
        {details.length > 0 && (
          <p className="truncate text-xs text-text-tertiary">{details.join(' · ')}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          size="sm"
          appearance="outline"
          disabled={disabled}
          onClick={() => onView(document)}
        >
          <Eye size={15} />
          Xem
        </Button>
        {onDelete && (
          <IconAction
            label={`Xóa ${document.title}`}
            icon={Trash2}
            variant="danger"
            disabled={disabled}
            onClick={() => onDelete(document)}
          />
        )}
      </div>
    </li>
  )
}
