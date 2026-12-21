import { useState } from 'react'
import Button from '../console/button'
import EmptyState from '../console/empty-state'
import { RefreshCw } from '../console/icons'
import Notice from '../console/notice'
import Status from '../console/status'
import RequiredDocumentChecklist from '../console/teacher-documents/RequiredDocumentChecklist'
import TeacherDocumentRow from '../console/teacher-documents/TeacherDocumentRow'
import TeacherDocumentsSkeleton from '../console/teacher-documents/TeacherDocumentsSkeleton'
import TeacherDocumentViewerDialog from '../teacher-profile/TeacherDocumentViewerDialog'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import {
  getAdminTeacherDocumentsOverview,
  type TeacherDocument,
} from '../../services/teacherDocumentService'

/** Read-only view of a teacher's submitted documents inside UserDetailDialog. */
export default function TeacherDocumentsPanel({ teacherId }: { teacherId: string }) {
  const resource = useScheduleResource(
    `admin-user-teacher-documents:${teacherId}`,
    () => getAdminTeacherDocumentsOverview(teacherId)
  )
  const [viewing, setViewing] = useState<TeacherDocument | null>(null)

  if (resource.status === 'idle' || resource.status === 'loading') {
    return <TeacherDocumentsSkeleton />
  }

  if (resource.status !== 'ready' || !resource.data) {
    return (
      <Notice tone="danger">
        <span>{resource.errorMessage || 'Không tải được giấy tờ của giáo viên.'}</span>
        <Button size="sm" appearance="outline" onClick={resource.reload}>
          <RefreshCw size={14} />
          Thử lại
        </Button>
      </Notice>
    )
  }

  const overview = resource.data

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Status tone={overview.complete ? 'success' : 'warning'}>
          {overview.complete ? 'Đủ giấy tờ' : `Thiếu ${overview.missingTypes.length}`}
        </Status>
        <span className="text-sm text-text-secondary">
          {overview.documents.length} giấy tờ đã nộp
        </span>
      </div>

      <RequiredDocumentChecklist overview={overview} />

      <section className="space-y-3" aria-label="Giấy tờ đã nộp">
        <h3 className="text-sm font-semibold text-text-primary">Giấy tờ đã nộp</h3>
        {overview.documents.length === 0 ? (
          <EmptyState title="Giáo viên chưa nộp giấy tờ nào" />
        ) : (
          <ul className="space-y-2.5">
            {overview.documents.map((doc) => (
              <TeacherDocumentRow key={doc.id} document={doc} onView={setViewing} />
            ))}
          </ul>
        )}
      </section>

      <TeacherDocumentViewerDialog
        teacherId={teacherId}
        document={viewing}
        onClose={() => setViewing(null)}
      />
    </div>
  )
}
