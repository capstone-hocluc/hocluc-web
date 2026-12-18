import { useRef, useState } from 'react'
import Button from '../../console/button'
import EmptyState from '../../console/empty-state'
import Notice from '../../console/notice'
import { Sparkles, Video, X } from '../../console/icons'
import { getErrorMessage } from '../../../lib/errors'
import {
  CONTENT_TEMPLATE_FILE_NAME,
  downloadContentTemplate,
  previewCourseContent,
  suggestDraftSkills,
  type CourseContentDraft,
  type DraftCourseContext,
} from '../../../services/courseContentImportService'
import { VIDEO_UPLOAD_TYPES, videoFileProblem } from '../../../services/fileService'
import { downloadBlob } from '../exam-doc/export/file-name'
import CourseContentPreview from './course-content-preview'
import CourseContentPreviewSkeleton from './course-content-preview-skeleton'
import CourseVideoUploadProgress from './course-video-upload-progress'
import ExcelImportButton from './excel-import-button'
import { draftCounts, videoKey, withSuggestions, type VideoFiles } from './course-content-draft'
import type { VideoUploadProgress } from './course-save-steps'

/**
 * The course's chapters and lessons from an Excel file: download the template, read a filled one
 * into a preview to edit, and pick the videos it names. The page saves it with the course.
 */
export default function CourseContentField({
  draft,
  files,
  onDraftChange,
  onFilesChange,
  reading,
  onReadingChange,
  disabled,
  appending,
  previewTab,
  uploading,
  course,
}: {
  draft: CourseContentDraft | null
  files: VideoFiles
  onDraftChange: (draft: CourseContentDraft | null) => void
  onFilesChange: (files: VideoFiles) => void
  reading: boolean
  onReadingChange: (reading: boolean) => void
  disabled?: boolean
  /** The course is saved already: imported chapters go after the ones it has. */
  appending: boolean
  previewTab?: 'chapters' | 'outcomes'
  /** The video being uploaded into the library right now, while the course is saved. */
  uploading?: { fileName: string; progress: VideoUploadProgress } | null
  /** The course around the content, which the AI reads to suggest skills; without it there is no suggesting. */
  course?: DraftCourseContext
}) {
  const workbookInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [suggesting, setSuggesting] = useState(false)
  const [suggested, setSuggested] = useState('')

  async function suggestSkills() {
    if (!draft || !course) return
    setSuggesting(true)
    setMessage('')
    setSuggested('')
    try {
      const sent = draft
      const result = await suggestDraftSkills(course, sent)
      onDraftChange(withSuggestions(sent, result))
      setSuggested(
        result.failed > 0
          ? `Đã gợi ý nhãn. ${result.failed} mục chưa gợi ý được, bấm lại để thử.`
          : 'Đã gợi ý nhãn. Bấm vào nhãn để chọn hoặc bỏ.'
      )
    } catch (error) {
      setMessage(getErrorMessage(error) || 'Không gợi ý được nhãn.')
    } finally {
      setSuggesting(false)
    }
  }

  async function readWorkbook(file?: File) {
    if (!file) return
    onReadingChange(true)
    setMessage('')
    try {
      onDraftChange(await previewCourseContent(file))
      setSuggested('')
    } catch (error) {
      setMessage(getErrorMessage(error) || 'Không đọc được file Excel.')
    } finally {
      onReadingChange(false)
    }
  }

  async function downloadTemplate() {
    setMessage('')
    try {
      downloadBlob(await downloadContentTemplate(), CONTENT_TEMPLATE_FILE_NAME)
    } catch (error) {
      setMessage(getErrorMessage(error) || 'Không tải được file mẫu.')
    }
  }

  function pickVideos(picked: FileList | null) {
    if (!picked?.length) return
    const next = new Map(files)
    const refused: string[] = []
    for (const file of Array.from(picked)) {
      const problem = videoFileProblem(file)
      if (problem) refused.push(`${file.name}: ${problem}`)
      else next.set(videoKey(file.name), file)
    }
    onFilesChange(next)
    setMessage(refused.join(' · '))
  }

  const counts = draft ? draftCounts(draft, files) : null
  const busy = disabled || reading || suggesting

  const importButton = (className?: string) => (
    <ExcelImportButton
      className={className}
      label={reading ? 'Đang đọc file...' : draft ? 'Chọn file khác' : 'Nhập từ Excel'}
      disabled={busy}
      onImport={() => workbookInput.current?.click()}
      onDownloadTemplate={() => void downloadTemplate()}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      {(draft || reading) && (
        <div className="flex flex-wrap items-center gap-3">
          {draft && (
            <>
              {course && (
                <Button
                  appearance="outline"
                  disabled={busy || draft.errors.length > 0}
                  onClick={() => void suggestSkills()}
                >
                  <Sparkles size={16} />
                  {suggesting ? 'Đang gợi ý nhãn...' : 'Gợi ý nhãn'}
                </Button>
              )}
              <Button
                appearance="outline"
                disabled={busy}
                onClick={() => videoInput.current?.click()}
              >
                <Video size={16} />
                Chọn video
              </Button>
              <Button
                appearance="ghost"
                variant="danger"
                disabled={busy}
                onClick={() => {
                  onDraftChange(null)
                  onFilesChange(new Map())
                  setSuggested('')
                }}
              >
                <X size={16} />
                Bỏ nội dung đã nhập
              </Button>
            </>
          )}
          {importButton('ml-auto')}
        </div>
      )}

      {!draft && !reading && (
        <EmptyState
          title={appending ? 'Thêm chương từ Excel' : 'Chưa có nội dung'}
          action={importButton()}
          className="min-h-96 justify-center"
        />
      )}

      <input
        ref={workbookInput}
        type="file"
        accept=".xlsx"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void readWorkbook(file)
        }}
      />
      <input
        ref={videoInput}
        type="file"
        multiple
        accept={VIDEO_UPLOAD_TYPES.join(',')}
        className="hidden"
        onChange={(event) => {
          pickVideos(event.target.files)
          event.target.value = ''
        }}
      />

      {message && (
        <Notice tone="danger">
          <span role="alert">{message}</span>
        </Notice>
      )}

      {suggested && !suggesting && (
        <Notice tone="info">
          <span role="status">{suggested}</span>
        </Notice>
      )}

      {uploading && (
        <CourseVideoUploadProgress fileName={uploading.fileName} progress={uploading.progress} />
      )}

      {reading && <CourseContentPreviewSkeleton />}

      {!reading && draft && draft.errors.length > 0 && (
        <Notice tone="danger">
          <span role="alert" className="flex flex-col gap-1">
            <span className="font-medium">
              File có {draft.errors.length} lỗi. Sửa trong Excel rồi chọn lại file.
            </span>
            <ul className="list-disc pl-5">
              {draft.errors.slice(0, 20).map((issue, index) => (
                <li key={index}>
                  {[
                    issue.sheetName,
                    issue.rowNumber ? `dòng ${issue.rowNumber}` : null,
                    issue.columnName,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  {': '}
                  {issue.message}
                </li>
              ))}
            </ul>
          </span>
        </Notice>
      )}

      {!reading && draft && draft.errors.length === 0 && counts && (
        <>
          <p className="text-sm text-text-secondary">
            {counts.outcomes} mục tiêu · {counts.chapters} chương · {counts.lessons} bài
            {appending && ' · thêm sau các chương đang có'}
            {counts.missingFiles > 0 && ` · ${counts.missingFiles} bài chưa chọn file video`}
            {counts.incompleteLessons > 0 &&
              ` · ${counts.incompleteLessons} bài thiếu video hoặc nội dung`}
          </p>
          <CourseContentPreview
            draft={draft}
            files={files}
            disabled={busy}
            onChange={onDraftChange}
            defaultTab={previewTab}
            appending={appending}
          />
        </>
      )}
    </div>
  )
}
