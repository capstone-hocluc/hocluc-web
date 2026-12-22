import { isCourseQuizType } from '../../../lib/quiz-types'
import type { TeacherQuizRecord, TeacherQuizType, UpdateTeacherQuizRequest } from '../../../services/teacherQuizService'
import { examSettingsOf, examUpdatePayload, passingMarkProblem, type ExamSettings } from './exam-settings'
import type { QuizFieldError } from './quiz-form-errors'

/** A lesson or chapter quiz without a pass mark shows an empty field: its attempts get no pass or fail. */
export function quizEditorSettingsOf(quiz: TeacherQuizRecord): ExamSettings {
  const settings = examSettingsOf(quiz, quiz.type === 'PLACEMENT')
  if (!isCourseQuizType(quiz.type)) return settings
  return {
    ...settings,
    duration: String(quiz.durationMinutes ?? 30),
    passingPercentage: quiz.passingPercentage == null ? '' : String(quiz.passingPercentage),
  }
}

/** A pass mark as the API takes it; an empty field sends none. */
export function passingMarkOf(text: string) {
  return text.trim() ? Number(text.trim()) : undefined
}

export function quizEditorUpdatePayload(settings: ExamSettings, type: TeacherQuizType, locked: boolean) {
  if (!isCourseQuizType(type)) return examUpdatePayload(settings, type === 'PLACEMENT', locked)
  const passingPercentage = passingMarkOf(settings.passingPercentage)
  return {
    title: settings.title.trim(),
    showAnswers: settings.showAnswers,
    ...(locked ? {} : {
      durationMinutes: Number(settings.duration),
      maxAttempts: Number(settings.maxAttempts),
      ...(passingPercentage !== undefined ? { passingPercentage } : {}),
    }),
  }
}

/** Only the settings a form changed on a lesson or chapter quiz, so a field nobody touched is never written again. */
export function quizSettingsChanges(settings: ExamSettings, saved: TeacherQuizRecord, locked: boolean): UpdateTeacherQuizRequest {
  const next: Record<string, unknown> = quizEditorUpdatePayload(settings, saved.type, locked)
  const before: Record<string, unknown> = quizEditorUpdatePayload(quizEditorSettingsOf(saved), saved.type, locked)
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== before[key]))
}

/** `saved` is the quiz as the server has it: the API cannot take away a pass mark it holds. */
export function courseQuizFieldErrors(settings: ExamSettings, saved: TeacherQuizRecord | null): Partial<Record<QuizFieldError, string>> {
  const errors: Partial<Record<QuizFieldError, string>> = {}
  if (!settings.title.trim()) errors.title = 'Nhập tên quiz trước khi lưu.'
  const duration = Number(settings.duration)
  if (!Number.isInteger(duration) || duration < 1 || duration > 600) errors.duration = 'Thời gian làm bài phải từ 1 đến 600 phút.'
  const attempts = Number(settings.maxAttempts)
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 999) errors.attempts = 'Số lần thử tối đa phải từ 1 đến 999.'
  const passing = passingMarkProblem(settings.passingPercentage)
  if (passing) errors.passing = passing
  else if (saved?.passingPercentage != null && !settings.passingPercentage.trim()) errors.passing = 'Không xóa được điểm đạt đã lưu. Hãy nhập điểm đạt mới.'
  return errors
}
