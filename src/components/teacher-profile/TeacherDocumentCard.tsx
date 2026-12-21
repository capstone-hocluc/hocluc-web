import Button from '../console/button'
import { Eye, FileText } from '../console/icons'
import Status from '../console/status'
import type { PublicTeacherDocument } from '../../services/teacherDocumentService'

interface TeacherDocumentCardProps {
  document: PublicTeacherDocument
  onView: (document: PublicTeacherDocument) => void
}

export default function TeacherDocumentCard({ document, onView }: TeacherDocumentCardProps) {
  const details = [
    document.issuer,
    document.issuedYear ? `Năm ${document.issuedYear}` : null,
  ].filter(Boolean)

  return (
    <li className="flex flex-col justify-between gap-3 rounded-xl border border-card-border bg-card-background p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-lg bg-background-gray-secondary text-icon-primary"
        >
          <FileText size={18} />
        </span>
        <div className="min-w-0 space-y-1">
          <Status tone="neutral">{document.typeName}</Status>
          <p className="text-sm font-semibold text-text-primary">{document.title}</p>
          {details.length > 0 && (
            <p className="text-xs text-text-tertiary">{details.join(' · ')}</p>
          )}
        </div>
      </div>

      <Button
        size="sm"
        appearance="outline"
        className="self-start sm:self-center"
        onClick={() => onView(document)}
      >
        <Eye size={15} />
        Xem
      </Button>
    </li>
  )
}
