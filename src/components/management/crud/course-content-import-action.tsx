import { useState } from 'react'
import Button from '../../console/button'
import { FileText } from '../../console/icons'
import CourseContentImportDialog from './course-content-import-dialog'

export default function CourseContentImportAction({
  courseId,
  previewTab,
  disabled,
  onRefresh,
}: {
  courseId: string
  previewTab: 'chapters' | 'outcomes'
  disabled?: boolean
  onRefresh: () => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button size="sm" appearance="outline" disabled={disabled} onClick={() => setOpen(true)}>
        <FileText size={16} />
        Nhập từ Excel
      </Button>
      {open && (
        <CourseContentImportDialog
          courseId={courseId}
          previewTab={previewTab}
          onClose={() => setOpen(false)}
          onRefresh={onRefresh}
        />
      )}
    </>
  )
}
