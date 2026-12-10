import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field from '../../console/form-field'
import FileField from '../../console/file-field'
import Notice from '../../console/notice'
import ReportTable from '../../console/report-table'
import { ArrowDown } from '../../console/icons'
import CourseImportCounts from './course-import-counts'
import CourseImportCourses from './course-import-courses'
import useCourseImport from './use-course-import'

/** Checks a course workbook, then imports it once the file has no error. */
export default function CourseImportDialog({
  onClose,
  onImported,
  onOpenCourse,
}: {
  onClose: () => void
  /** The page behind reloads its courses, its pending count and its subject counts. */
  onImported: () => void
  onOpenCourse: (id: string) => void
}) {
  const { file, pick, report, stage, busy, error, downloadTemplate, check, save } =
    useCourseImport(onImported)
  const errors = report?.errors ?? []
  const warnings = report?.warnings ?? []
  const invalid = errors.length > 0
  const saved = report?.saved ?? false
  const checked = report !== null && !invalid

  const footer = saved ? (
    <Button appearance="outline" onClick={onClose}>
      Đóng
    </Button>
  ) : (
    <>
      <Button appearance="outline" onClick={onClose} disabled={busy}>
        Hủy
      </Button>
      {checked ? (
        <Button onClick={() => void save()} disabled={busy || report.courses.length === 0}>
          {stage === 'save' ? 'Đang nhập...' : `Nhập ${report.courses.length} khóa`}
        </Button>
      ) : (
        <Button onClick={() => void check()} disabled={busy || !file}>
          {stage === 'check' ? 'Đang kiểm tra...' : 'Kiểm tra file'}
        </Button>
      )}
    </>
  )

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!busy}
      maxWidth={760}
      title="Nhập khóa học từ Excel"
      description="Khóa nhập vào là bản nháp và lên bán qua bước duyệt như khóa tạo tay."
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        <Button appearance="outline" className="w-fit" onClick={() => void downloadTemplate()} disabled={busy}>
          <ArrowDown size={16} />
          {stage === 'template' ? 'Đang tải...' : 'Tải file mẫu'}
        </Button>
        <Field label="File Excel">
          <FileField
            value={file}
            onChange={pick}
            accept=".xlsx"
            ariaLabel="File Excel nhập khóa học"
            placeholder="Chọn hoặc kéo file .xlsx vào đây"
            disabled={busy}
          />
        </Field>
        {error && (
          <Notice tone="danger">
            <span role="alert">{error}</span>
          </Notice>
        )}
        {report && invalid && (
          <>
            <Notice tone="danger">
              <span role="alert">
                Chưa nhập được: file có {errors.length} lỗi. Sửa trong Excel rồi kiểm tra lại.
              </span>
            </Notice>
            <ReportTable items={errors} tone="danger" />
            {warnings.length > 0 && (
              <>
                <p className="text-sm font-medium text-text-primary">{warnings.length} cảnh báo</p>
                <ReportTable items={warnings} tone="warning" />
              </>
            )}
          </>
        )}
        {checked && (
          <>
            {saved && (
              <Notice tone="info">
                <span role="status">Đã nhập {report.courses.length} khóa.</span>
              </Notice>
            )}
            {report.counts && <CourseImportCounts counts={report.counts} />}
            <p className="text-sm font-medium text-text-primary">
              {report.courses.length} khóa trong file
            </p>
            <CourseImportCourses
              courses={report.courses}
              onOpenCourse={saved ? onOpenCourse : undefined}
            />
            {warnings.length > 0 && (
              <>
                <p className="text-sm font-medium text-text-primary">{warnings.length} cảnh báo</p>
                <ReportTable items={warnings} tone="warning" />
              </>
            )}
          </>
        )}
      </div>
    </ConsoleDialog>
  )
}
