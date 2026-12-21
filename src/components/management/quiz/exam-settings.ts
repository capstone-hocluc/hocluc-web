import type { CreateTeacherQuizRequest, TeacherQuizRecord, UpdateTeacherQuizRequest } from '../../../services/teacherQuizService'

export type AssessmentType = 'EXAM' | 'PLACEMENT'

/** An exam's settings as the form holds them: numbers and dates as the text of their inputs. */
export interface ExamSettings {
  description: string
  title: string
  courseId: string
  /** A mock exam placed in one lesson, of any course; '' for one on a main course as a whole. */
  lessonId: string
  duration: string
  maxAttempts: string
  passingPercentage: string
  availableFrom: string
  availableUntil: string
  showAnswers: boolean
  practiceAllowed: boolean
  /** A mock exam also listed on the public free mock exam page, open to every student. */
  freeForAll: boolean
}

export function examSettingsOf(quiz: TeacherQuizRecord | null, placement: boolean): ExamSettings {
  return {
    description: quiz?.description ?? '',
    title: quiz?.title ?? '',
    courseId: quiz?.courseId ?? '',
    lessonId: quiz?.lessonId ?? '',
    duration: String(quiz?.durationMinutes ?? (placement ? 30 : 120)),
    maxAttempts: String(quiz?.maxAttempts ?? 1),
    passingPercentage: String(quiz?.passingPercentage ?? 60),
    availableFrom: toDateTimeLocal(quiz?.availableFrom),
    availableUntil: toDateTimeLocal(quiz?.availableUntil),
    showAnswers: quiz?.showAnswers ?? false,
    practiceAllowed: quiz?.practiceAllowed ?? !placement,
    freeForAll: quiz?.freeForAll ?? false,
  }
}

/**
 * The first thing wrong with the settings, or '' when they can be saved. {@code saved} is the exam as the server has
 * it: a date it holds cannot be cleared through the API. A new mock exam needs its main course.
 */
export function validateExamSettings(settings: ExamSettings, placement: boolean, saved: TeacherQuizRecord | null) {
  if (!settings.title.trim()) return 'Nhập tên đề thi trước khi lưu.'
  if (!placement && !saved && !settings.courseId && !settings.lessonId) return 'Chọn khóa học chính cho đề thi.'
  const duration = Number(settings.duration)
  if (!Number.isInteger(duration) || duration < 1 || duration > 600) return 'Thời gian làm bài phải từ 1 đến 600 phút.'
  const attempts = Number(settings.maxAttempts)
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 999) return 'Số lượt làm tối đa phải từ 1 đến 999.'
  // A placement test has no pass mark and is always open: its settings show neither, so neither is checked or sent.
  if (placement) return ''
  const passingProblem = passingMarkProblem(settings.passingPercentage)
  if (passingProblem) return passingProblem
  if (settings.availableFrom && Number.isNaN(new Date(settings.availableFrom).getTime())) return 'Thời điểm bắt đầu không hợp lệ.'
  if (settings.availableUntil && Number.isNaN(new Date(settings.availableUntil).getTime())) return 'Thời hạn làm bài không hợp lệ.'
  if (settings.availableFrom && settings.availableUntil &&
    new Date(settings.availableUntil).getTime() <= new Date(settings.availableFrom).getTime()) {
    return 'Thời hạn làm bài phải sau thời điểm bắt đầu.'
  }
  if (saved?.availableFrom && !settings.availableFrom) return 'API hiện tại không hỗ trợ xóa thời điểm bắt đầu đã lưu. Hãy chọn thời điểm mới.'
  if (saved?.availableUntil && !settings.availableUntil) return 'API hiện tại không hỗ trợ xóa hạn làm bài đã lưu. Hãy chọn hạn mới.'
  return ''
}

/** What is wrong with a pass mark as typed, or '' when it can be saved. An empty one passes here. */
export function passingMarkProblem(text: string) {
  const trimmed = text.trim()
  const passing = Number(trimmed)
  const decimalDigits = trimmed.split('.')[1]?.length ?? 0
  if (!Number.isFinite(passing) || passing < 0 || passing > 100 || decimalDigits > 2) {
    return 'Điểm đạt phải từ 0 đến 100%, tối đa 2 chữ số thập phân.'
  }
  return ''
}

/** The rules a learner sits under; a placement has no pass mark, answer review, practice or schedule of its own. */
function examRules(settings: ExamSettings, placement: boolean) {
  return {
    durationMinutes: Number(settings.duration),
    maxAttempts: Number(settings.maxAttempts),
    ...(!placement ? {
      passingPercentage: Number(settings.passingPercentage),
      showAnswers: settings.showAnswers,
      practiceAllowed: settings.practiceAllowed,
      freeForAll: settings.freeForAll,
      ...(fromDateTimeLocal(settings.availableFrom) ? { availableFrom: fromDateTimeLocal(settings.availableFrom) } : {}),
      ...(fromDateTimeLocal(settings.availableUntil) ? { availableUntil: fromDateTimeLocal(settings.availableUntil) } : {}),
    } : {}),
  }
}

export function examCreatePayload(settings: ExamSettings, type: AssessmentType): CreateTeacherQuizRequest {
  const placement = type === 'PLACEMENT'
  return {
    type,
    ...(settings.lessonId ? { lessonId: settings.lessonId } : settings.courseId ? { courseId: settings.courseId } : {}),
    title: settings.title.trim(),
    description: settings.description.trim(),
    ...examRules(settings, placement),
  }
}

/** Once a learner has sat the exam only its name and description may change. */
export function examUpdatePayload(settings: ExamSettings, placement: boolean, locked: boolean) {
  return {
    title: settings.title.trim(),
    ...(placement ? { description: settings.description.trim() } : {}),
    ...(locked ? {} : examRules(settings, placement)),
  }
}

/** The first thing wrong with an exam of that kind, or '' when it can be saved. `saved` is null for a new exam. */
export function validateExam(settings: ExamSettings, type: AssessmentType | null, saved: TeacherQuizRecord | null) {
  if (!type) return 'Chọn loại đề.'
  if (type === 'EXAM' && !settings.courseId && !settings.lessonId) return 'Chọn khóa học chính hoặc bài học cho đề thi thử.'
  return validateExamSettings(settings, type === 'PLACEMENT', saved)
}

/** What saving a draft nobody sat sends: its name, the rules of its kind, and its kind or course when they changed. */
export function examSavePayload(settings: ExamSettings, type: AssessmentType, saved: TeacherQuizRecord): UpdateTeacherQuizRequest {
  return {
    ...(type !== saved.type ? { type } : {}),
    ...(settings.courseId && settings.courseId !== saved.courseId ? { courseId: settings.courseId } : {}),
    title: settings.title.trim(),
    description: settings.description.trim(),
    ...examRules(settings, type === 'PLACEMENT'),
  }
}

/** The settings a kind starts from when the author picks it: its usual time, and practice for a mock exam only. */
export function withKindDefaults(settings: ExamSettings, type: AssessmentType): ExamSettings {
  const usual = { EXAM: '120', PLACEMENT: '30' }
  const other = type === 'EXAM' ? usual.PLACEMENT : usual.EXAM
  return { ...settings, practiceAllowed: type === 'EXAM', freeForAll: type === 'EXAM' && settings.freeForAll, duration: settings.duration === other ? usual[type] : settings.duration }
}

export function toDateTimeLocal(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

export function fromDateTimeLocal(value: string) {
  return value ? new Date(value).toISOString() : undefined
}

export function dateTimeMillis(value: string | null | undefined) {
  if (!value) return null
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

export function isExamLocked(quiz: TeacherQuizRecord | null | undefined) {
  return Boolean(quiz?.locked || (quiz?.attemptCount ?? 0) > 0)
}
