import { useState } from 'react'
import Button from '../button'
import ConfirmDialog from '../confirm-dialog'
import EmptyState from '../empty-state'
import { Plus, RefreshCw } from '../icons'
import Notice from '../notice'
import Status from '../status'
import { Card } from '../../tailgrids/core/card'
import { useTeacherDocuments } from '../../../hooks/useTeacherDocuments'
import { getErrorMessage } from '../../../lib/errors'
import { TEACHER_DOCUMENT_MAX_COUNT } from '../../../lib/teacher-documents'
import {
  deleteMyTeacherDocument,
  type TeacherDocument,
} from '../../../services/teacherDocumentService'
import TeacherDocumentViewerDialog from '../../teacher-profile/TeacherDocumentViewerDialog'
import RequiredDocumentChecklist from './RequiredDocumentChecklist'
import TeacherDocumentRow from './TeacherDocumentRow'
import TeacherDocumentsSkeleton from './TeacherDocumentsSkeleton'
import UploadTeacherDocumentDialog from './UploadTeacherDocumentDialog'

export default function TeacherDocumentsTab() {
  const { overview, status, errorMessage, reload, refreshInBackground } = useTeacherDocuments()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [viewing, setViewing] = useState<TeacherDocument | null>(null)
  const [deleting, setDeleting] = useState<TeacherDocument | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const documents = overview?.documents ?? []
  const types = overview?.types ?? []
  const atLimit = documents.length >= TEACHER_DOCUMENT_MAX_COUNT
  const defaultTypeId = overview?.missingTypes[0]?.id ?? types[0]?.id

  const handleConfirmDelete = async () => {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteMyTeacherDocument(deleting.id)
      setDeleting(null)
      await refreshInBackground()
    } catch (error) {
      setDeleteError(getErrorMessage(error))
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <Card className="space-y-6 bg-transparent p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl leading-7 font-semibold text-text-primary">Giấy tờ</h2>
            {overview && (
              <Status tone={overview.complete ? 'success' : 'warning'}>
                {overview.complete
                  ? 'Đủ giấy tờ'
                  : `Thiếu ${overview.missingTypes.length} loại bắt buộc`}
              </Status>
            )}
          </div>
          <p className="text-xs text-text-tertiary">
            Tối đa {TEACHER_DOCUMENT_MAX_COUNT} tệp (PDF, PNG, JPG, WEBP), mỗi tệp tối đa 10 MB.
          </p>
        </div>

        <Button
          onClick={() => setUploadOpen(true)}
          disabled={status !== 'ready' || atLimit || types.length === 0}
        >
          <Plus size={16} />
          Tải giấy tờ lên
        </Button>
      </div>

      {atLimit && (
        <Notice tone="warning">
          Bạn đã đạt giới hạn {TEACHER_DOCUMENT_MAX_COUNT} giấy tờ. Xóa bớt giấy tờ cũ nếu cần tải lên tệp mới.
        </Notice>
      )}

      {(status === 'idle' || status === 'loading') && <TeacherDocumentsSkeleton />}

      {status === 'error' && (
        <Notice tone="danger">
          <span>{errorMessage || 'Không tải được danh sách giấy tờ.'}</span>
          <Button size="sm" appearance="outline" onClick={() => void reload()}>
            <RefreshCw size={14} />
            Thử lại
          </Button>
        </Notice>
      )}

      {status === 'ready' && overview && (
        <div className="space-y-6">
          <RequiredDocumentChecklist overview={overview} />

          <section className="space-y-3" aria-label="Giấy tờ đã tải lên">
            <h3 className="text-sm font-semibold text-text-primary">
              Giấy tờ đã nộp ({documents.length})
            </h3>
            {documents.length === 0 ? (
              <EmptyState
                title="Chưa có giấy tờ nào"
                action={
                  types.length > 0 ? (
                    <Button size="sm" onClick={() => setUploadOpen(true)}>
                      <Plus size={15} />
                      Tải giấy tờ lên
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {documents.map((doc) => (
                  <TeacherDocumentRow
                    key={doc.id}
                    document={doc}
                    onView={setViewing}
                    onDelete={(item) => {
                      setDeleteError('')
                      setDeleting(item)
                    }}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {uploadOpen && overview && (
        <UploadTeacherDocumentDialog
          types={overview.types}
          defaultTypeId={defaultTypeId}
          currentCount={documents.length}
          onClose={() => setUploadOpen(false)}
          onUploaded={refreshInBackground}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Xóa giấy tờ?"
          description={
            <>
              <strong>{deleting.title}</strong>
              {deleteError && (
                <span role="alert" className="mt-2 block text-danger">
                  {deleteError}
                </span>
              )}
            </>
          }
          cancelLabel="Hủy"
          confirmLabel="Xóa"
          variant="danger"
          busy={deleteBusy}
          busyLabel="Đang xóa..."
          onCancel={() => {
            if (!deleteBusy) setDeleting(null)
          }}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}

      {overview && (
        <TeacherDocumentViewerDialog
          teacherId={overview.teacherId}
          document={viewing}
          onClose={() => setViewing(null)}
        />
      )}
    </Card>
  )
}
