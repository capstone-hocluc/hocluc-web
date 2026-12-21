import { useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import EmptyState from '../../console/empty-state'
import { RefreshCw } from '../../console/icons'
import Notice from '../../console/notice'
import Status from '../../console/status'
import RequiredDocumentChecklist from '../../console/teacher-documents/RequiredDocumentChecklist'
import TeacherDocumentRow from '../../console/teacher-documents/TeacherDocumentRow'
import TeacherDocumentsSkeleton from '../../console/teacher-documents/TeacherDocumentsSkeleton'
import TeacherDocumentViewerDialog from '../../teacher-profile/TeacherDocumentViewerDialog'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import {
  getAdminTeacherDocumentsOverview,
  type TeacherDocument,
  type TeacherDocumentStatus,
} from '../../../services/teacherDocumentService'

interface TeacherDocumentsDetailDialogProps {
  teacher: TeacherDocumentStatus
  onClose: () => void
}

export default function TeacherDocumentsDetailDialog({
  teacher,
  onClose,
}: TeacherDocumentsDetailDialogProps) {
  const resource = useScheduleResource(
    `admin-teacher-documents:${teacher.teacherId}`,
    () => getAdminTeacherDocumentsOverview(teacher.teacherId)
  )
  const [viewing, setViewing] = useState<TeacherDocument | null>(null)
  const overview = resource.data

  return (
    <>
      <ConsoleDialog
        open
        onClose={onClose}
        title={teacher.name}
        description={teacher.email}
        maxWidth={720}
        footer={
          <Button appearance="outline" onClick={onClose}>
            Đóng
          </Button>
        }
      >
        {(resource.status === 'idle' || resource.status === 'loading') && (
          <TeacherDocumentsSkeleton />
        )}

        {(resource.status === 'error' || resource.status === 'forbidden' || resource.status === 'not-found') && (
          <Notice tone="danger">
            <span>{resource.errorMessage || 'Không tải được giấy tờ của giáo viên.'}</span>
            <Button size="sm" appearance="outline" onClick={resource.reload}>
              <RefreshCw size={14} />
              Thử lại
            </Button>
          </Notice>
        )}

        {resource.status === 'ready' && overview && (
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

            <section className="space-y-3" aria-label="Danh sách giấy tờ đã nộp">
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
          </div>
        )}
      </ConsoleDialog>

      <TeacherDocumentViewerDialog
        teacherId={teacher.teacherId}
        document={viewing}
        onClose={() => setViewing(null)}
      />
    </>
  )
}
