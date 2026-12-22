import { useState } from 'react'
import { ApiError } from '../../../lib/api'
import { updateTeacherQuiz, type TeacherQuizRecord } from '../../../services/teacherQuizService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import QuizSettingsFields, { type QuizSettingsValues } from './QuizSettingsFields'
import { isExamLocked } from './exam-settings'
import { courseQuizFieldErrors, quizEditorSettingsOf, quizSettingsChanges } from './quiz-editor-settings'
import { formatApiError, mapTeacherQuizValidationErrors, type QuizFieldError } from './quiz-form-errors'

const FIELD_OF: Record<keyof QuizSettingsValues, QuizFieldError | null> = {
  title: 'title', duration: 'duration', attempts: 'attempts', passingPercentage: 'passing', showAnswers: null,
}

/**
 * A lesson or chapter quiz's settings, changed from the quiz list without opening its questions. The server's own
 * rule applies: once learners have sat the quiz its time, attempts and pass mark stay; its name and answer review
 * may still change.
 */
export default function QuizListSettingsDialog({ quiz, onClose, onSaved }: {
  quiz: TeacherQuizRecord
  onClose: () => void
  /** The server took the change. Not called when nothing changed. */
  onSaved: () => void
}) {
  const locked = isExamLocked(quiz)
  const [settings, setSettings] = useState(() => quizEditorSettingsOf(quiz))
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<QuizFieldError, string>>>({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const values: QuizSettingsValues = {
    title: settings.title,
    duration: settings.duration,
    attempts: settings.maxAttempts,
    passingPercentage: settings.passingPercentage,
    showAnswers: settings.showAnswers,
  }

  function change<K extends keyof QuizSettingsValues>(key: K, value: QuizSettingsValues[K]) {
    setSettings((current) => ({ ...current, [key === 'attempts' ? 'maxAttempts' : key]: value }))
    const field = FIELD_OF[key]
    if (field) setFieldErrors(({ [field]: _gone, ...rest }) => rest)
  }

  async function save() {
    if (saving) return
    const problems = courseQuizFieldErrors(settings, quiz)
    // The rules of a quiz learners have sat are not sent, so only its name can stop the save.
    const blocking = locked ? (problems.title ? { title: problems.title } : {}) : problems
    setFieldErrors(blocking)
    if (Object.keys(blocking).length > 0) return
    const changes = quizSettingsChanges(settings, quiz, locked)
    if (Object.keys(changes).length === 0) {
      onClose()
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateTeacherQuiz(quiz.id, changes)
      onSaved()
    } catch (failure) {
      const { fields, unmapped } = mapTeacherQuizValidationErrors(failure instanceof ApiError ? failure.errors ?? {} : {})
      setFieldErrors(fields)
      setError(unmapped.length > 0 ? unmapped.join('; ') : Object.keys(fields).length > 0 ? '' : formatApiError(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <ConsoleDialog open onClose={onClose} dismissable={!saving} maxWidth={560} title="Thiết lập bài kiểm tra"
      onSubmit={() => void save()}
      footer={<>
        <Button appearance="outline" onClick={onClose} disabled={saving}>Hủy</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu'}</Button>
      </>}>
      <div className="flex flex-col gap-4">
        {error && <Notice tone="danger" role="alert">{error}</Notice>}
        <QuizSettingsFields quiz={quiz} values={values} onChange={change} fieldErrors={fieldErrors}
          nameDisabled={saving} rulesDisabled={saving || locked} locked={locked} />
      </div>
    </ConsoleDialog>
  )
}
