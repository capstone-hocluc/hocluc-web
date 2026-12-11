import { useRef, useState } from 'react'
import { useCurrentUser } from '../../../hooks/useCurrentUser'
import { createTeacherQuiz, getTeacherQuizzes, type TeacherQuizRecord } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import { fieldControlClass, textareaControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import ExamKindFields from './ExamKindFields'
import ExamFreeForAllField from './ExamFreeForAllField'
import ExamRuleFields from './ExamRuleFields'
import QuizTargetFields from './QuizTargetFields'
import { useQuizTarget } from './use-quiz-target'
import { findPendingExamCreateCandidates, pendingExamCreate, type PendingExamCreate } from './exam-create'
import { examCreatePayload, examSettingsOf, validateExam, withKindDefaults, type AssessmentType, type ExamSettings } from './exam-settings'
import { formatApiError, isAmbiguousCreateFailure } from './quiz-form-errors'

/**
 * Makes an exam draft, a mock exam of a course or a placement test as the author chooses here, with the rules of that
 * kind, then hands it to the question editor. A request with no clear answer is never sent
 * again from here: the list is searched for its result instead.
 */
export default function ExamCreateDialog({ onClose, onCreated }: {
  onClose: () => void
  onCreated: (quiz: TeacherQuizRecord) => void
}) {
  const { profile: currentUser } = useCurrentUser()
  const [type, setType] = useState<AssessmentType | null>(null)
  const [settings, setSettings] = useState<ExamSettings>(() => examSettingsOf(null, true))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ambiguous, setAmbiguous] = useState(false)
  const pendingRef = useRef<PendingExamCreate | null>(null)
  const target = useQuizTarget()
  const [inLesson, setInLesson] = useState(false)
  // A mock exam in a lesson takes that lesson's course; one on a main course as a whole has no lesson.
  const placed: ExamSettings = type === 'EXAM' && inLesson
    ? { ...settings, courseId: target.course.id, lessonId: target.lesson.id }
    : { ...settings, lessonId: '' }

  const update = <K extends keyof ExamSettings>(key: K, value: ExamSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }))
    setError('')
  }

  const create = async () => {
    if (busy || ambiguous) return
    const problem = type === 'EXAM' && inLesson && !target.complete
      ? 'Chọn khóa học, chương và bài học cho đề thi thử.'
      : validateExam(placed, type, null)
    if (problem || !type) { setError(problem); return }
    setBusy(true)
    setError('')
    try {
      pendingRef.current = pendingExamCreate(type, placed, await getTeacherQuizzes(), currentUser?.id ?? null)
      let created: TeacherQuizRecord
      try {
        created = await createTeacherQuiz(examCreatePayload(placed, type))
      } catch (creationError) {
        if (!isAmbiguousCreateFailure(creationError)) throw creationError
        setAmbiguous(true)
        throw new Error('Không xác định được máy chủ đã tạo đề hay chưa. Đừng gửi tạo lại; hãy kiểm tra danh sách thủ công trước.',
          { cause: creationError })
      }
      pendingRef.current = null
      onCreated(created)
    } catch (createError) {
      setError(formatApiError(createError))
    } finally {
      setBusy(false)
    }
  }

  const checkPendingCreate = async () => {
    if (busy) return
    setBusy(true)
    try {
      const candidates = findPendingExamCreateCandidates(await getTeacherQuizzes(), pendingRef.current)
      setError(candidates.length === 0
        ? 'Chưa thấy đề phù hợp trong danh sách. Kết quả tạo vẫn chưa xác định; đừng gửi tạo lại. Hãy quay về danh sách và kiểm tra sau.'
        : candidates.length === 1
          ? 'Có một đề phù hợp nhưng chưa xác nhận được đây là đúng lần gửi này. Hãy đóng hộp thoại và tự kiểm tra trong danh sách trước khi mở đề đó.'
          : `Có ${candidates.length} đề phù hợp nên không thể xác định đề vừa tạo. Hãy đóng hộp thoại và kiểm tra thủ công.`)
    } catch (checkError) {
      setError('Không thể xác nhận kết quả tạo đề: ' + formatApiError(checkError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog open onClose={onClose} dismissable={!busy} maxWidth={640}
      title="Tạo đề"
      onSubmit={() => void (ambiguous ? checkPendingCreate() : create())}
      footer={<>
        <Button appearance="outline" onClick={onClose} disabled={busy}>{ambiguous ? 'Đóng' : 'Hủy'}</Button>
        <Button type="submit" disabled={busy}>
          {busy ? 'Đang xử lý...' : ambiguous ? 'Kiểm tra danh sách' : 'Tạo và soạn câu hỏi'}
        </Button>
      </>}>
      <div className="flex flex-col gap-4">
        <ExamKindFields type={type} courseId={settings.courseId} disabled={busy || ambiguous}
          onTypeChange={(next) => { setType(next); setSettings((current) => withKindDefaults(current, next)); setError('') }}
          onCourseChange={(courseId) => update('courseId', courseId)}
          lessonPlace={{
            inLesson,
            onChange: (next) => { setInLesson(next); setError('') },
            fields: <QuizTargetFields target={target} disabled={busy || ambiguous} invalid={false} onChange={() => setError('')} />,
          }} />
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          Tên đề
          <input className={fieldControlClass} value={settings.title} maxLength={500} autoFocus disabled={busy || ambiguous}
            placeholder="Ví dụ: Đề thi thử V-ACT số 02"
            onChange={(event) => update('title', event.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          Mô tả
          <textarea className={textareaControlClass} value={settings.description} disabled={busy || ambiguous}
            onChange={(event) => update('description', event.target.value)} placeholder="Nhập mô tả ngắn" />
        </label>
        {type && <ExamRuleFields settings={settings} onChange={update} placement={type === 'PLACEMENT'} disabled={busy || ambiguous} />}
        {type === 'EXAM' && (
          <ExamFreeForAllField checked={settings.freeForAll} onChange={(checked) => update('freeForAll', checked)} disabled={busy || ambiguous} />
        )}
        {error && <Notice tone={ambiguous ? 'warning' : 'danger'} role="alert">{error}</Notice>}
      </div>
    </ConsoleDialog>
  )
}
