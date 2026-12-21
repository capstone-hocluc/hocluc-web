import { useState } from 'react'
import Button from '../console/button'
import { RefreshCw } from '../console/icons'
import Notice from '../console/notice'
import ConsoleSheet from '../console/sheet'
import TeacherDocumentViewerDialog from '../teacher-profile/TeacherDocumentViewerDialog'
import TeacherProfileBody from '../teacher-profile/TeacherProfileBody'
import TeacherProfileSkeleton from '../teacher-profile/TeacherProfileSkeleton'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import type { PublicTeacherDocument } from '../../services/teacherDocumentService'
import { getTeacherProfile } from '../../services/teacherService'

interface RoomTeacherProfileSheetProps {
  teacherId: string
  teacherName: string | null
  open: boolean
  onClose: () => void
}

export default function RoomTeacherProfileSheet({
  teacherId,
  teacherName,
  open,
  onClose,
}: RoomTeacherProfileSheetProps) {
  const resource = useScheduleResource(
    open ? `room-teacher-profile:${teacherId}` : null,
    async () => {
      const response = await getTeacherProfile(teacherId)
      if (!response.data) throw new Error('Không tìm thấy hồ sơ giảng viên.')
      return response.data
    }
  )
  const [viewingDocument, setViewingDocument] = useState<PublicTeacherDocument | null>(null)

  return (
    <>
      <ConsoleSheet
        open={open && !viewingDocument}
        onClose={onClose}
        title={teacherName ? `Giáo viên: ${teacherName}` : 'Thông tin giảng viên'}
      >
        {(resource.status === 'idle' || resource.status === 'loading') && (
          <TeacherProfileSkeleton compact />
        )}

        {resource.status === 'not-found' && (
          <Notice tone="warning">Không tìm thấy hồ sơ giảng viên.</Notice>
        )}

        {(resource.status === 'error' || resource.status === 'forbidden') && (
          <Notice tone="danger">
            <span>{resource.errorMessage || 'Không tải được thông tin giảng viên.'}</span>
            <Button size="sm" appearance="outline" onClick={resource.reload}>
              <RefreshCw size={14} />
              Thử lại
            </Button>
          </Notice>
        )}

        {resource.status === 'ready' && resource.data && (
          <TeacherProfileBody
            profile={resource.data}
            compact
            openCoursesInNewTab
            onViewDocument={setViewingDocument}
          />
        )}
      </ConsoleSheet>

      <TeacherDocumentViewerDialog
        teacherId={teacherId}
        document={viewingDocument}
        onClose={() => setViewingDocument(null)}
      />
    </>
  )
}
