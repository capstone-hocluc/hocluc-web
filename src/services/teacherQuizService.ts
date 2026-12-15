import { accessTokenRole, ApiError, request, type ApiResponse } from '../lib/api'
import { can, ROLE_PERMISSIONS } from '../lib/permissions'
import type { UserRole } from './userService'

export type TeacherQuizType = 'PLACEMENT' | 'QUICK' | 'LESSON' | 'CHAPTER' | 'EXAM'
export type TeacherQuizStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type TeacherQuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER' | 'LONG_ANSWER'

export interface TeacherQuizRecord {
  id: string
  replacesQuizId?: string | null
  replacesQuizTitle?: string | null
  type: TeacherQuizType
  status: TeacherQuizStatus
  title: string
  description: string | null
  courseId: string | null
  courseTitle: string | null
  chapterId: string | null
  chapterTitle: string | null
  lessonId: string | null
  lessonTitle: string | null
  durationMinutes: number | null
  maxAttempts: number
  passingPercentage: number | null
  showAnswers: boolean
  availableFrom: string | null
  availableUntil: string | null
  practiceAllowed: boolean
  freeForAll?: boolean
  totalMarks: number | null
  marksSum: number | null
  questionCount: number
  missingAnswerCount: number
  needsReviewCount: number
  attemptCount: number
  /** Attempts sat on the versions this quiz replaced. */
  previousAttemptCount?: number
  locked: boolean
  publishProblems: string[] | null
  createdById: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface TeacherQuizOption {
  id: string
  sequence: number
  label: string
  text: string
  correct: boolean
}

export interface TeacherQuizQuestion {
  id: string
  sequence: number
  sectionId: string | null
  groupId: string | null
  questionText: string
  questionType: TeacherQuestionType
  /** Legacy field; current BE TeacherQuestionResponse does not return it. */
  difficulty?: string | null
  categoryId: string | null
  categoryName: string | null
  explanation: string | null
  imageUrl: string | null
  sourcePage: number | null
  /** What the question is worth: its own marks when marksFixed, else its equal share of the quiz total. */
  marks: number | null
  marksFixed: boolean
  needsReview: boolean
  reviewNote: string | null
  correctLabels: string
  options: TeacherQuizOption[]
}

export interface TeacherQuizSection {
  id: string
  parentId: string | null
  title: string
  sequence: number
  categoryId: string | null
  categoryName: string | null
  suggestedMinutes: number | null
  questionCount: number
  firstQuestion: number
  lastQuestion: number
  children: TeacherQuizSection[]
}

export interface TeacherQuizEditor {
  quiz: TeacherQuizRecord
  sections: TeacherQuizSection[]
  groups: Array<{
    id: string
    sectionId: string | null
    instruction: string | null
    passage: string | null
    imageUrl: string | null
    sourcePage: number | null
    sequence: number
    firstQuestion: number
    lastQuestion: number
    questionIds: string[]
  }>
  questions: TeacherQuizQuestion[]
  pages: Array<{ pageNumber: number; url: string; width: number | null; height: number | null }>
}

export interface CreateTeacherQuizRequest {
  type: TeacherQuizType
  courseId?: string
  chapterId?: string
  lessonId?: string
  title: string
  description?: string
  durationMinutes?: number
  maxAttempts?: number
  passingPercentage?: number
  showAnswers?: boolean
  availableFrom?: string
  availableUntil?: string
  practiceAllowed?: boolean
  freeForAll?: boolean
  examFileUrl?: string
}

export interface UpdateTeacherQuizRequest {
  /** Turns a draft nobody took into the other kind of exam: EXAM (with its course) or PLACEMENT. */
  type?: 'EXAM' | 'PLACEMENT'
  courseId?: string
  title?: string
  description?: string
  durationMinutes?: number
  maxAttempts?: number
  passingPercentage?: number
  showAnswers?: boolean
  availableFrom?: string
  availableUntil?: string
  practiceAllowed?: boolean
  freeForAll?: boolean
  examFileUrl?: string
}

export interface SaveTeacherQuestionRequest {
  difficulty?: string
  questionText: string
  questionType?: TeacherQuestionType
  explanation?: string
  imageUrl?: string
  categoryId?: string
  sectionId?: string
  groupId?: string
  sourcePage?: number
  marks?: number
  needsReview?: boolean
  reviewNote?: string
  options?: Array<{ text: string; correct: boolean }>
}

export interface TeacherQuizSectionSpec {
  /** An existing section, kept with its id; none for a new one. */
  id?: string
  title: string
  categoryId?: string
  suggestedMinutes?: number
  fromQuestion?: number
  toQuestion?: number
  children?: TeacherQuizSectionSpec[]
}

export class AmbiguousTeacherQuestionSaveError extends Error {
  constructor() {
    super('Không xác định được máy chủ đã lưu câu hỏi hay chưa.')
    this.name = 'AmbiguousTeacherQuestionSaveError'
  }
}

export function isDefiniteTeacherQuestionWriteRejection(error: unknown) {
  return error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408
}

const QUESTION_TYPES = new Set<TeacherQuestionType>([
  'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'LONG_ANSWER',
])

function isNullableString(value: unknown) {
  return value === null || typeof value === 'string'
}

function isNullableNumber(value: unknown) {
  return value === null || typeof value === 'number'
}

function isTeacherQuizQuestion(value: unknown): value is TeacherQuizQuestion {
  if (!value || typeof value !== 'object') return false
  const question = value as Record<string, unknown>
  return typeof question.id === 'string' && Boolean(question.id.trim()) &&
    typeof question.sequence === 'number' &&
    isNullableString(question.sectionId) && isNullableString(question.groupId) &&
    typeof question.questionText === 'string' &&
    typeof question.questionType === 'string' && QUESTION_TYPES.has(question.questionType as TeacherQuestionType) &&
    (question.difficulty === undefined || isNullableString(question.difficulty)) && isNullableString(question.categoryId) &&
    isNullableString(question.categoryName) && isNullableString(question.explanation) &&
    isNullableString(question.imageUrl) && isNullableNumber(question.sourcePage) &&
    isNullableNumber(question.marks) && typeof question.marksFixed === 'boolean' &&
    typeof question.needsReview === 'boolean' &&
    isNullableString(question.reviewNote) && typeof question.correctLabels === 'string' &&
    Array.isArray(question.options) && question.options.every((option) => {
      if (!option || typeof option !== 'object') return false
      const item = option as Record<string, unknown>
      return typeof item.id === 'string' && Boolean(item.id.trim()) &&
        typeof item.sequence === 'number' && typeof item.label === 'string' &&
        typeof item.text === 'string' && typeof item.correct === 'boolean'
    })
}

export async function requireData<T>(path: string, fallback: string, options?: Parameters<typeof request<T>>[1]): Promise<T> {
  if (options?.method && options.method !== 'GET') assertQuizWriteAccess()
  const response = await request<T>(path, { auth: true, guardIdentity: true, ...options })
  if (!response.data) throw new Error(fallback)
  return response.data
}

// Check again for every write, including later requests of a multi-step save after
// an active-role switch. No grants are inferred from the /teacher URL or scopes
// belonging to another role. BE remains authoritative for entity/state checks.
export function assertQuizWriteAccess(): void {
  const role = accessTokenRole()
  if (!role || !Object.hasOwn(ROLE_PERMISSIONS, role) || !can(role as UserRole, 'QUIZ_WRITE')) {
    throw new ApiError('Vai trò đang dùng không được quản lý bài kiểm tra.', 403)
  }
}

export const quizPath = (quizId?: string) =>
  quizId ? `/api/v1/teacher/quizzes/${encodeURIComponent(quizId)}` : '/api/v1/teacher/quizzes'

export function getTeacherQuizzes(courseId?: string): Promise<TeacherQuizRecord[]> {
  const query = courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''
  return requireData(`${quizPath()}${query}`, 'Không thể tải danh sách bài kiểm tra.')
}

/** One question of a sheet save: a known one by id (with its words only when they changed), a new one by key. */
export interface QuizSheetQuestion {
  id?: string
  key?: string
  /** The passage it reads from: the group's id or key. */
  group?: string
  question?: SaveTeacherQuestionRequest
}

export interface QuizSheetSave {
  version: number
  content: Record<string, unknown>
  questions: QuizSheetQuestion[]
  groups: Array<{ id?: string; key?: string; instruction?: string; passage?: string }>
  sections: TeacherQuizSectionSpec[]
}

export interface QuizSheet {
  /** Null for a quiz never written as a sheet. */
  content: Record<string, unknown> | null
  version: number
  /** After a save: the ids of the new questions and passages, by the keys the sheet gave them. */
  ids: Record<string, string>
  /** After a save: the quiz as it now is. */
  editor: TeacherQuizEditor | null
}

export function getQuizSheet(quizId: string): Promise<QuizSheet> {
  return requireData(`${quizPath(quizId)}/sheet`, 'Không tải được trang đề.')
}

/** Saves the sheet with the questions, passages and parts it holds, at once. A 409 means it was saved elsewhere since. */
export function saveQuizSheet(quizId: string, body: QuizSheetSave): Promise<QuizSheet> {
  return requireData(`${quizPath(quizId)}/sheet`, 'Không lưu được trang đề.', { method: 'PUT', body })
}

export function getTeacherQuiz(quizId: string): Promise<TeacherQuizEditor> {
  return requireData(quizPath(quizId), 'Không thể tải nội dung bài kiểm tra.')
}

export interface TeacherQuizImportResult {
  sectionsAdded: number
  groupsAdded: number
  questionsAdded: number
  needsReview: number
  missingAnswers: number
  answerKeySource: string | null
  warnings: string[] | null
  totalQuestions: number
}

function validImportResult(result: TeacherQuizImportResult) {
  return result && [result.sectionsAdded, result.groupsAdded, result.questionsAdded,
    result.needsReview, result.missingAnswers, result.totalQuestions].every(value => Number.isInteger(value) && value >= 0) &&
    (result.warnings === null || (Array.isArray(result.warnings) && result.warnings.every(warning => typeof warning === 'string')))
}

export class AmbiguousQuizImportError extends Error {
  constructor() {
    super('Chưa xác nhận được kết quả nhập. Hãy tải lại bài để kiểm tra trước khi nhập thêm; không gửi lại file ngay.')
    this.name = 'AmbiguousQuizImportError'
  }
}

export async function importTeacherQuizFile(quizId: string, file: File): Promise<TeacherQuizImportResult> {
  assertQuizWriteAccess()
  if (!/\.(docx|txt|md)$/i.test(file.name) || file.size === 0) {
    throw new ApiError('Chọn file .docx, .txt hoặc .md có nội dung câu hỏi.', 400)
  }
  // Recheck state on the server: another user may have published the draft or started an attempt.
  const { quiz } = await getTeacherQuiz(quizId)
  if (quiz.status !== 'DRAFT' || quiz.locked || quiz.attemptCount > 0) {
    throw new ApiError('Chỉ nhập câu hỏi vào bản nháp chưa có lượt làm. Hãy tải lại bài để kiểm tra trạng thái.', 409)
  }
  const body = new FormData()
  body.append('file', file)
  let result: TeacherQuizImportResult
  try {
    result = await requireData(`${quizPath(quizId)}/import/file?mode=APPEND`, 'Không thể xác nhận kết quả nhập.', {
      method: 'POST', body, timeoutMs: 120_000,
    })
  } catch (error) {
    if (isDefiniteTeacherQuestionWriteRejection(error)) throw error
    throw new AmbiguousQuizImportError()
  }
  if (!validImportResult(result)) {
    throw new AmbiguousQuizImportError()
  }
  return result
}

export function createTeacherQuiz(payload: CreateTeacherQuizRequest): Promise<TeacherQuizRecord> {
  return requireData(quizPath(), 'Không thể tạo bài kiểm tra.', { method: 'POST', body: payload })
}

export function updateTeacherQuiz(quizId: string, payload: UpdateTeacherQuizRequest): Promise<TeacherQuizRecord> {
  return requireData(quizPath(quizId), 'Không thể lưu thông tin bài kiểm tra.', { method: 'PUT', body: payload })
}

export async function deleteTeacherQuiz(quizId: string): Promise<void> {
  assertQuizWriteAccess()
  await request(quizPath(quizId), { method: 'DELETE', auth: true, guardIdentity: true })
}

function sendPublish(quizId: string): Promise<TeacherQuizRecord> {
  return requireData(`${quizPath(quizId)}/publish`, 'Không thể xuất bản bài kiểm tra.', { method: 'POST' })
}

/** True when the only thing holding a publish back is questions flagged for review, which the author may accept. */
function onlyReviewHolds(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.code !== 'QUIZ_NOT_READY' || !error.errors) return false
  const reasons = Object.entries(error.errors)
  return reasons.length > 0 && reasons.every(([key, reason]) => /^q\d+$/.test(key) && reason.startsWith('needs review'))
}

/**
 * Publishes the quiz. Publishing is the author's own decision, made after the flagged questions were shown on the
 * paper, so a question still flagged for review is taken as accepted; every other problem still holds it back.
 */
export async function publishTeacherQuiz(quizId: string): Promise<TeacherQuizRecord> {
  try {
    return await sendPublish(quizId)
  } catch (error) {
    if (!onlyReviewHolds(error)) throw error
    const editor = await getTeacherQuiz(quizId)
    const flagged = editor.questions.filter((question) => question.needsReview).map((question) => question.id)
    if (flagged.length === 0) throw error
    await markTeacherQuestionsReviewed(quizId, flagged)
    return sendPublish(quizId)
  }
}

export function unpublishTeacherQuiz(quizId: string): Promise<TeacherQuizRecord> {
  return requireData(`${quizPath(quizId)}/unpublish`, 'Không thể ẩn bài kiểm tra.', { method: 'POST' })
}

export function duplicateTeacherQuiz(quizId: string): Promise<TeacherQuizRecord> {
  return requireData(`${quizPath(quizId)}/duplicate`, 'Không thể sao chép bài kiểm tra.', { method: 'POST' })
}

export async function setTeacherQuizLayout(quizId: string, sections: TeacherQuizSectionSpec[]): Promise<TeacherQuizSection[]> {
  let savedSections: TeacherQuizSection[]
  try {
    savedSections = await requireData(`${quizPath(quizId)}/sections`, 'Không thể lưu cấu trúc đề thi.', {
      method: 'PUT',
      body: { sections },
    })
  } catch (error) {
    if (isDefiniteTeacherQuestionWriteRejection(error)) throw error
    throw new AmbiguousTeacherQuestionSaveError()
  }

  const savedIds = Array.isArray(savedSections) ? savedSections.map((section) => section?.id) : []
  if (!Array.isArray(savedSections) || savedSections.length !== sections.length ||
      savedSections.some((section) => !section || typeof section.id !== 'string' || !section.id.trim() ||
        typeof section.title !== 'string' || typeof section.sequence !== 'number') ||
      new Set(savedIds).size !== sections.length) {
    throw new AmbiguousTeacherQuestionSaveError()
  }

  return savedSections
}

export async function addTeacherQuizQuestions(quizId: string, questions: SaveTeacherQuestionRequest[]): Promise<TeacherQuizQuestion[]> {
  let savedQuestions: TeacherQuizQuestion[]
  try {
    savedQuestions = await requireData(`${quizPath(quizId)}/questions`, 'Không thể thêm câu hỏi.', {
      method: 'POST',
      body: { questions },
    })
  } catch (error) {
    if (isDefiniteTeacherQuestionWriteRejection(error)) throw error
    throw new AmbiguousTeacherQuestionSaveError()
  }

  const savedIds = Array.isArray(savedQuestions) ? savedQuestions.map((question) => question?.id) : []
  if (!Array.isArray(savedQuestions) || savedQuestions.length !== questions.length ||
      savedQuestions.some((question) => !isTeacherQuizQuestion(question)) ||
      new Set(savedIds).size !== questions.length) {
    throw new AmbiguousTeacherQuestionSaveError()
  }

  return savedQuestions
}

export async function reorderTeacherQuizQuestions(quizId: string, questionIds: string[]): Promise<TeacherQuizQuestion[]> {
  let savedQuestions: TeacherQuizQuestion[]
  try {
    savedQuestions = await requireData(`${quizPath(quizId)}/questions/order`, 'Không thể sắp xếp câu hỏi.', {
      method: 'PUT',
      body: { questionIds },
    })
  } catch (error) {
    if (isDefiniteTeacherQuestionWriteRejection(error)) throw error
    throw new AmbiguousTeacherQuestionSaveError()
  }

  const savedIds = Array.isArray(savedQuestions) ? savedQuestions.map((question) => question?.id) : []
  const requestedIds = new Set(questionIds)
  if (!Array.isArray(savedQuestions) || savedQuestions.length !== questionIds.length ||
      savedQuestions.some((question, index) => !isTeacherQuizQuestion(question) || question.id !== questionIds[index]) ||
      new Set(savedIds).size !== questionIds.length || requestedIds.size !== questionIds.length ||
      savedIds.some((id) => typeof id !== 'string' || !requestedIds.has(id))) {
    throw new AmbiguousTeacherQuestionSaveError()
  }

  return savedQuestions
}

export async function updateTeacherQuizQuestion(questionId: string, payload: SaveTeacherQuestionRequest): Promise<TeacherQuizQuestion> {
  let savedQuestion: TeacherQuizQuestion
  try {
    savedQuestion = await requireData(`/api/v1/teacher/questions/${encodeURIComponent(questionId)}`, 'Không thể lưu câu hỏi.', {
      method: 'PUT',
      body: payload,
    })
  } catch (error) {
    if (isDefiniteTeacherQuestionWriteRejection(error)) throw error
    throw new AmbiguousTeacherQuestionSaveError()
  }

  if (!isTeacherQuizQuestion(savedQuestion) || savedQuestion.id !== questionId) {
    throw new AmbiguousTeacherQuestionSaveError()
  }
  return savedQuestion
}

export async function deleteTeacherQuizQuestion(questionId: string): Promise<void> {
  assertQuizWriteAccess()
  let response: ApiResponse<unknown>
  try {
    response = await request(`/api/v1/teacher/questions/${encodeURIComponent(questionId)}`, {
      method: 'DELETE',
      auth: true,
      guardIdentity: true,
    })
  } catch (error) {
    if (isDefiniteTeacherQuestionWriteRejection(error)) throw error
    throw new AmbiguousTeacherQuestionSaveError()
  }

  if (!response || response.success !== true) throw new AmbiguousTeacherQuestionSaveError()
}

export interface TeacherAttemptRecord {
  attemptId: string
  studentId: string
  studentName: string | null
  studentEmail: string | null
  mode: string
  status: string
  attemptNumber: number
  startedAt: string | null
  submittedAt: string | null
  autoSubmitted: boolean
  percentage: number | null
  correctCount: number | null
  totalQuestions: number | null
  passed: boolean | null
  timeSpentSeconds: number | null
  /** Sat on a version of the quiz that this one has since replaced. */
  previousVersion?: boolean
}

export interface TeacherQuizStats {
  quizId: string
  gradedAttempts: number
  inProgressAttempts: number
  practiceAttempts: number
  averagePercentage: number | null
  passRate: number | null
}

export function getTeacherQuizAttempts(quizId: string): Promise<TeacherAttemptRecord[]> {
  return requireData(`${quizPath(quizId)}/attempts`, 'Không thể tải danh sách bài làm.')
}

export function getTeacherQuizStats(quizId: string): Promise<TeacherQuizStats> {
  return requireData(`${quizPath(quizId)}/stats`, 'Không thể tải thống kê bài kiểm tra.')
}

// Marks the given questions as reviewed (clears their needs-review flag).
export async function markTeacherQuestionsReviewed(quizId: string, questionIds: string[]): Promise<void> {
  await requireData(`${quizPath(quizId)}/questions/reviewed`, 'Không thể cập nhật trạng thái duyệt.', {
    method: 'POST',
    body: { questionIds },
  })
}

export interface TeacherAttemptReviewOption {
  optionId: string
  optionText: string
  correct: boolean
  sequence: number
}

export interface TeacherAttemptReviewQuestion {
  questionId: string
  sequence: number
  questionText: string
  imageUrl: string | null
  categoryName: string | null
  explanation: string | null
  options: TeacherAttemptReviewOption[]
  selectedOptionId: string | null
  selectedOptionIds?: string[] | null
  answered: boolean
  correct: boolean
}

export interface TeacherAttemptReview {
  attemptId: string
  quizId: string
  quizTitle: string
  totalQuestions: number
  correctCount: number
  overallPercentage: number
  questions: TeacherAttemptReviewQuestion[]
}

export function getTeacherAttemptReview(attemptId: string): Promise<TeacherAttemptReview> {
  return requireData(
    `/api/v1/teacher/attempts/${encodeURIComponent(attemptId)}`,
    'Không thể tải chi tiết bài làm.'
  )
}
