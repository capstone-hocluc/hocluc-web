import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import { fieldControlClass, textareaControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import ExamKindFields from './ExamKindFields'
import ExamRuleFields from './ExamRuleFields'
import ExamScheduleFields from './ExamScheduleFields'
import ExamFreeForAllField from './ExamFreeForAllField'
import type { AssessmentType, ExamSettings } from './exam-settings'

/**
 * The settings of an exam being edited, in a dialog over its questions. Changes stay in the editor's form until
 * it is saved. A draft nobody sat can still become the other kind of exam, or move to another course.
 */
export default function ExamSettingsDialog({
  open, onClose, kind, onKindChange, settings, onChange, courseName, lessonName, error, nameDisabled, rulesDisabled, locked, published, fromRequired, untilRequired,
}: {
  open: boolean
  onClose: () => void
  /** Why the last save stopped, shown here too since the panel covers the editor's own message. */
  error: string
  kind: AssessmentType
  onKindChange: (kind: AssessmentType) => void
  settings: ExamSettings
  onChange: <K extends keyof ExamSettings>(key: K, value: ExamSettings[K]) => void
  courseName: string
  /** The lesson a mock exam sits in; '' for one on a course as a whole. It stays in that lesson. */
  lessonName: string
  nameDisabled: boolean
  rulesDisabled: boolean
  /** Learners have sat the exam: only its name and description may change. */
  locked: boolean
  /** Published or archived: shown read-only. */
  published: boolean
  fromRequired: boolean
  untilRequired: boolean
}) {
  const mockExam = kind === 'EXAM'
  return (
    <ConsoleDialog open={open} onClose={onClose} maxWidth={640} title="Thiết lập đề" footer={<Button onClick={onClose}>Xong</Button>}>
      <div className="flex flex-col gap-4">
        {error && <Notice tone="danger" role="alert">{error}</Notice>}
        {rulesDisabled && (
          <p className="m-0 text-sm">
            <span className="block text-xs font-medium text-text-tertiary">Loại đề</span>
            <strong className="text-text-primary">{mockExam ? 'Thi thử' : 'Đánh giá đầu vào'}</strong>
          </p>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          Tên đề
          <input className={fieldControlClass} value={settings.title} maxLength={500} disabled={nameDisabled}
            onChange={(event) => onChange('title', event.target.value)} placeholder="Nhập tên đề" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          Mô tả
          <textarea className={textareaControlClass} value={settings.description} disabled={nameDisabled}
            onChange={(event) => onChange('description', event.target.value)} placeholder="Nhập mô tả ngắn" />
        </label>
        {!rulesDisabled && !lessonName ? (
          <ExamKindFields type={kind} courseId={settings.courseId} disabled={false}
            onTypeChange={onKindChange} onCourseChange={(courseId) => onChange('courseId', courseId)} />
        ) : courseName && (
          <p className="m-0 text-sm">
            <span className="block text-xs font-medium text-text-tertiary">{lessonName ? 'Bài học' : 'Khóa học'}</span>
            <strong className="text-text-primary">{lessonName ? `${lessonName} · ${courseName}` : courseName}</strong>
          </p>
        )}
        <ExamRuleFields settings={settings} onChange={onChange} placement={!mockExam} disabled={rulesDisabled} />
        {mockExam && (
          <ExamScheduleFields settings={settings} onChange={onChange} disabled={rulesDisabled}
            fromRequired={fromRequired} untilRequired={untilRequired} />
        )}
        {mockExam && (
          <ExamFreeForAllField checked={settings.freeForAll} onChange={(checked) => onChange('freeForAll', checked)} disabled={rulesDisabled} />
        )}
        {locked && <Notice tone="warning">Đề đã có lượt thi. Các quy định và câu hỏi được khóa; bạn vẫn có thể đổi tên đề.</Notice>}
        {published && <Notice tone="info">Đề đã xuất bản hoặc lưu trữ được mở chỉ xem. Hãy tạo bản nháp để chỉnh sửa nhằm giữ nguyên đề gốc.</Notice>}
      </div>
    </ConsoleDialog>
  )
}
