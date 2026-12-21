import type { PublicTeacherDocument } from '../../services/teacherDocumentService'
import TeacherDocumentCard from './TeacherDocumentCard'

interface TeacherProfileDocumentsProps {
  documents: PublicTeacherDocument[]
  onViewDocument: (document: PublicTeacherDocument) => void
  compact?: boolean
}

export default function TeacherProfileDocuments({
  documents,
  onViewDocument,
  compact = false,
}: TeacherProfileDocumentsProps) {
  return (
    <section
      aria-label="Bằng cấp và chứng chỉ"
      className={
        compact
          ? 'space-y-3'
          : 'space-y-4 rounded-2xl border border-card-border bg-card-background p-6'
      }
    >
      <div className="space-y-1">
        <h2 className={compact ? 'text-base font-semibold text-text-primary' : 'text-2xl! leading-snug! font-semibold tracking-tight! text-text-primary'}>
          Bằng cấp và chứng chỉ
        </h2>
        <p className="text-xs text-text-tertiary">Do giáo viên tự nộp.</p>
      </div>

      {documents.length === 0 ? (
        <p className="text-sm text-text-secondary">Chưa có bằng cấp hoặc chứng chỉ nào được công khai.</p>
      ) : (
        <ul className="space-y-2.5">
          {documents.map((document) => (
            <TeacherDocumentCard
              key={document.id}
              document={document}
              onView={onViewDocument}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
