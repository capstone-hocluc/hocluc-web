import { useEffect, useRef, useState } from 'react'
import { useQuizAccess } from '../../../hooks/useQuizAccess'
import { ApiError } from '../../../lib/api'
import { getErrorMessage } from '../../../lib/errors'
import { AmbiguousQuizImportError, importTeacherQuizFile, type TeacherQuizImportResult } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'

const sample = `Câu 1. [Điền nội dung câu hỏi tại đây]
A. [Điền nội dung lựa chọn A tại đây]
B. [Điền nội dung lựa chọn B tại đây]
C. [Điền nội dung lựa chọn C tại đây]
D. [Điền nội dung lựa chọn D tại đây]
Đáp án: [Điền ký tự đáp án đúng tại đây]
Giải thích: [Điền giải thích tại đây hoặc xóa dòng này]
`
const sampleFiles = [
  { format: 'Word (.docx)', extension: 'docx' },
  { format: 'TXT (.txt)', extension: 'txt' },
  { format: 'Markdown (.md)', extension: 'md' },
]

interface Props {
  quizId: string
  open: boolean
  onClose: () => void
  onReload: () => void
  onBusyChange?: (busy: boolean) => void
  /** Saves what the sheet holds before a file is sent: false when it could not be saved, and then nothing is sent. */
  beforeImport?: () => Promise<boolean>
}

/**
 * One entry point for course quizzes, placement assessments and mock exams, opened from the editor's Công cụ menu.
 * The chosen file is kept while the dialog is closed.
 */
export default function QuizImportDialog({ quizId, open, onClose, onReload, onBusyChange, beforeImport }: Props) {
  const [file, setFile] = useState<File | null>(null)
  if (!open) return null
  return (
    <ImportDialog quizId={quizId} file={file} onFileChange={setFile} beforeImport={beforeImport}
      onBusyChange={onBusyChange} onExit={(reload) => {
        onClose()
        if (reload) onReload()
      }} />
  )
}

function ImportDialog({ quizId, file, onFileChange, onExit, onBusyChange, beforeImport }: {
  quizId: string
  file: File | null; onFileChange: (file: File | null) => void
  onExit: (reload: boolean) => void
  onBusyChange?: (busy: boolean) => void
  beforeImport?: () => Promise<boolean>
}) {
  const access = useQuizAccess()
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!fileInput.current) return
    const selected = new DataTransfer()
    if (file) selected.items.add(file)
    fileInput.current.files = selected.files
  }, [file])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<TeacherQuizImportResult | null>(null)
  const [uncertain, setUncertain] = useState(false)
  const inFlight = useRef(false)
  const attempted = useRef(false)

  const submit = async () => {
    if (!access.canWrite || !file || pending || inFlight.current || result || uncertain) return
    inFlight.current = true
    setPending(true)
    onBusyChange?.(true)
    setError('')
    try {
      // A sheet save still on its way after the import would take the imported questions out again.
      if (beforeImport && !(await beforeImport())) {
        setError('Trang đề chưa lưu được. Xem thông báo dưới trang giấy rồi thử lại.')
        return
      }
      attempted.current = true
      setResult(await importTeacherQuizFile(quizId, file))
    } catch (cause) {
      setUncertain(cause instanceof AmbiguousQuizImportError)
      setError(cause instanceof ApiError && cause.status === 403
        ? 'Bạn không có quyền nhập câu hỏi vào bài này. Chuyên môn và khóa học do máy chủ kiểm tra.'
        : cause instanceof ApiError && cause.status === 413
          ? 'File vượt giới hạn tải lên của máy chủ. Hãy chia thành các file nhỏ hơn.'
          : getErrorMessage(cause))
    } finally {
      inFlight.current = false
      setPending(false)
      onBusyChange?.(false)
    }
  }
  const close = () => { if (!inFlight.current) onExit(attempted.current) }

  return (
    <ConsoleDialog open title="Nhập câu hỏi từ file" description="Thêm câu hỏi vào cuối bản nháp hiện tại." maxWidth={640}
      dismissable={!pending} onClose={close}
      footer={<>
        <Button appearance="outline" disabled={pending} onClick={close}>{result || uncertain ? 'Tải lại bài để kiểm tra' : 'Đóng'}</Button>
        {!result && !uncertain && <Button disabled={!file || pending || !access.canWrite} onClick={() => void submit()}>
          {pending ? 'Đang nhập...' : 'Nhập vào bản nháp'}
        </Button>}
      </>}
    >
      <div className="space-y-4">
        {result ? <>
          <Notice>Đã nhập câu hỏi vào bản nháp. Bài chưa được tự động xuất bản.</Notice>
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-card-border p-4 text-sm">
            {[
              ['Câu hỏi đã thêm', result.questionsAdded], ['Tổng câu hỏi', result.totalQuestions],
              ['Phần đã thêm', result.sectionsAdded], ['Nhóm đã thêm', result.groupsAdded],
              ['Câu cần rà soát', result.needsReview], ['Câu thiếu đáp án', result.missingAnswers],
            ].map(([label, count]) => <div key={label}><dt className="text-text-tertiary">{label}</dt><dd className="m-0 font-semibold text-text-primary">{count}</dd></div>)}
          </dl>
          {Boolean(result.warnings?.length) && <Notice tone="warning"><div><strong>Cảnh báo từ máy chủ</strong><ul className="mt-2 list-disc space-y-1 pl-5">{result.warnings?.map((warning, index) => <li key={index} className="whitespace-pre-wrap break-words">{warning}</li>)}</ul></div></Notice>}
          <p className="text-sm text-text-tertiary">Kiểm tra câu hỏi, đáp án và môn đánh giá trước khi xuất bản. Nhóm câu hỏi hoặc phần lồng nhau chưa hỗ trợ sửa sẽ được giữ ở chế độ chỉ xem.</p>
        </> : <>
          <Notice tone="warning">Nội dung được lưu trực tiếp vào bản nháp sau khi nhập. Câu hỏi cũ được giữ nguyên. Không có bước xem trước trước khi lưu.</Notice>
          <label className="flex flex-col gap-2 text-sm font-medium text-text-primary">
            File câu hỏi (.docx, .txt, .md)
            <input ref={fileInput} type="file" accept=".docx,.txt,.md" disabled={pending || uncertain} className="w-full rounded-xl border border-card-border p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-background-gray-secondary file:px-3 file:py-2 file:text-text-primary"
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null
                onFileChange(null)
                setError('')
                if (!selected) return
                if (!/\.(docx|txt|md)$/i.test(selected.name)) { setError('Chỉ hỗ trợ file .docx, .txt hoặc .md.'); return }
                if (selected.size === 0) { setError('File đang trống. Hãy chọn file có nội dung câu hỏi.'); return }
                onFileChange(selected)
              }} />
          </label>
          <details className="rounded-xl border border-card-border p-3 text-sm text-text-tertiary">
            <summary className="cursor-pointer font-medium text-text-primary">Hướng dẫn định dạng và file mẫu</summary>
            <div className="mt-3 space-y-4">
              <ol className="list-decimal space-y-2 pl-5">
                <li>Bắt đầu mỗi câu bằng <code>Câu 1.</code>, <code>Câu 2.</code>… Mỗi lựa chọn <code>A.</code>, <code>B.</code>, <code>C.</code>… nằm trên một dòng riêng.</li>
                <li>Ghi đáp án ở dòng <code>Đáp án: B</code>. Có thể thêm dòng <code>Giải thích:</code> ngay bên dưới.</li>
                <li>Dùng văn bản thường trong Word. Lưu TXT/Markdown bằng UTF-8. Giữ tiền tố và cách xuống dòng như mẫu.</li>
              </ol>
              <p className="text-xs">Mỗi câu chỉ chọn một đáp án đúng. Câu nhiều đáp án do BE nhập vào sẽ chỉ xem trong editor. Import chưa hỗ trợ các dạng câu hỏi khác.</p>
              <div>
                <p className="mb-2 font-medium text-text-primary">Mẫu cấu trúc câu hỏi</p>
                <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-background-gray-secondary p-3 text-xs leading-6">{sample}</pre>
              </div>
              <div>
                <p className="mb-2 font-medium text-text-primary">Tải file mẫu</p>
                <p className="mb-3 text-xs">Ba định dạng cùng một mẫu điền trống. Thay nội dung trong ngoặc vuông. Dòng đáp án chỉ ghi ký tự lựa chọn đúng. Sao chép khối câu hỏi và tăng số thứ tự để thêm câu.</p>
                <div className="flex flex-wrap gap-2">
                  {sampleFiles.map(({ format, extension }) => (
                    <Button key={extension} asChild appearance="outline" size="sm" className="min-h-10">
                      <a href={`${import.meta.env.BASE_URL}templates/quiz-import/mau-nhap-cau-hoi.${extension}`} download={`mau-nhap-cau-hoi.${extension}`} aria-label={`Tải file mẫu ${format}`}>
                        {format}
                      </a>
                    </Button>
                  ))}
                </div>
              </div>
              <p className="border-t border-card-border pt-3 text-xs">Chưa hỗ trợ Excel/PDF trong luồng nhập thêm này. Kiểm tra lại nội dung sau khi nhập, nhất là ảnh, bảng và công thức trong Word.</p>
            </div>
          </details>
        </>}
        {pending && <p role="status" className="text-sm text-text-tertiary">Đang xử lý file. Vui lòng chờ và không gửi lại yêu cầu.</p>}
        {error && <Notice tone="danger" role="alert">{error}</Notice>}
      </div>
    </ConsoleDialog>
  )
}
