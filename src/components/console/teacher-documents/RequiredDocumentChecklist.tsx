import Status from '../status'
import { buildRequiredChecklist } from '../../../lib/teacher-documents'
import type { TeacherDocumentsOverview } from '../../../services/teacherDocumentService'

interface RequiredDocumentChecklistProps {
  overview: TeacherDocumentsOverview
}

export default function RequiredDocumentChecklist({ overview }: RequiredDocumentChecklistProps) {
  const items = buildRequiredChecklist(overview)
  if (items.length === 0) return null

  return (
    <section className="space-y-3" aria-label="Giấy tờ bắt buộc">
      <h3 className="text-sm font-semibold text-text-primary">Giấy tờ bắt buộc</h3>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {items.map(({ type, submitted, count }) => (
          <li
            key={type.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-card-border bg-background-gray-secondary/50 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text-primary">{type.name}</p>
              {type.description && (
                <p className="truncate text-xs text-text-tertiary">{type.description}</p>
              )}
            </div>
            <Status tone={submitted ? 'success' : 'warning'}>
              {submitted ? `Đã nộp (${count})` : 'Còn thiếu'}
            </Status>
          </li>
        ))}
      </ul>
    </section>
  )
}
