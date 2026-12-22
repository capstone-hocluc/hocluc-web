import { ApiError, request } from '../lib/api'

export interface QuizOption {
  id: string
  optionText: string
  sequence: number
}

export interface QuizQuestion {
  id: string
  questionText: string
  questionType: string
  sequence: number
  imageUrl: string | null
  categoryId: string | null
  categoryName: string | null
  /** Layout section the question belongs to; null for plain quizzes. */
  sectionId?: string | null
  /** The shared passage it is read with; null when it stands alone. */
  groupId?: string | null
  options: QuizOption[]
}

/** A part of the paper; a top-level part may hold sub-parts. */
export interface QuizPaperSection {
  id: string
  parentId: string | null
  title: string
  sequence: number
  children?: QuizPaperSection[]
}

/** Questions read with one passage (and/or picture). */
export interface QuizPaperGroup {
  id: string
  instruction: string | null
  passage: string | null
  imageUrl: string | null
}

export interface QuizAttemptSummary {
  attemptId: string
  attemptNumber: number
  status: string
  startedAt: string
  submittedAt: string | null
  autoSubmitted: boolean
  score: number
  maxScore?: number | null
  percentage: number
  passed: boolean | null
  timeSpentSeconds: number | null
  /** Missing only when served by an older backend. Never infer a missing mode. */
  mode?: 'EXAM' | 'PRACTICE' | null
  /** Sat on a version of the quiz that this one has since replaced. */
  previousVersion?: boolean
}

export async function getQuizAttemptHistory(quizId: string): Promise<QuizAttemptSummary[]> {
  const response = await request<QuizAttemptSummary[]>(
    `/api/v1/assessments/quizzes/${encodeURIComponent(quizId)}/attempts/me`, { auth: true }
  )
  if (!Array.isArray(response.data)) throw new Error('Không thể tải lịch sử làm bài kiểm tra.')
  return response.data
}

export interface QuizDetail {
  id: string
  type: string
  title: string
  description: string | null
  durationMinutes: number | null
  maxAttempts: number
  passingPercentage: number | null
  showAnswers: boolean
  questionCount: number
  sectionCourseId: string | null
  sectionCourseTitle: string | null
  chapterId: string | null
  chapterTitle: string | null
  lessonId: string | null
  lessonTitle: string | null
  attemptsUsed: number
  bestPercentage: number | null
  passed: boolean
  locked: boolean
  lockReason: string | null
  inProgressAttemptId: string | null
  /** Paper layout; absent or empty for a plain quiz. */
  sections?: QuizPaperSection[]
  groups?: QuizPaperGroup[]
  questions: QuizQuestion[]
  attempts: QuizAttemptSummary[]
  /** The quiz now in use in this one's place, when it was replaced by an edited version. */
  replacedByQuizId?: string | null
}

export interface StartAttemptResult {
  attemptId: string
  quizId: string
  attemptNumber: number
  startedAt: string
  deadlineAt: string
  remainingSeconds: number
  resumed: boolean
}

export interface SavedAttemptAnswer {
  questionId: string
  /** The choice on a single-answer question. */
  selectedOptionId: string | null
  /** The options ticked on a multiple-answer question. */
  selectedOptionIds?: string[] | null
}

export interface QuizAttemptDetail {
  attemptId: string
  quizId: string
  quizType: string
  quizTitle: string
  status: string
  attemptNumber: number
  mode?: 'EXAM' | 'PRACTICE' | null
  /** A practice run on chosen sections covers only their questions; empty means the whole paper. */
  sectionIds?: string[] | null
  /** A paused practice run refuses answers until it is resumed. */
  paused?: boolean
  pausedAt?: string | null
  startedAt: string
  deadlineAt: string
  remainingSeconds: number
  submittedAt: string | null
  autoSubmitted: boolean
  durationMinutes: number
  totalQuestions: number
  answeredCount: number
  answers: SavedAttemptAnswer[]
}

/** A single-answer question sends its choice; a multiple-answer question sends every option ticked (none = unanswered). */
export interface SaveQuizAnswerRequest {
  questionId: string
  selectedOptionId?: string | null
  selectedOptionIds?: string[]
}

export interface QuizReviewOption {
  optionId: string
  optionText: string
  correct: boolean
  sequence: number
}

/** Where a student goes back to for what a wrong answer showed missing: a video minute, a whole video, or a lesson. */
export interface QuizReviewRewatch {
  lessonId: string
  lessonTitle: string
  chapterId: string
  chapterTitle: string
  courseId: string
  courseTitle: string
  matchedBy: 'MARKER' | 'VIDEO' | 'SKILL'
  videoId: string | null
  videoTitle: string | null
  /** The marker's second, 0 for a whole video, null for a lesson. */
  second: number | null
}

/** What the picked wrong option says about the student; null codes when nobody labelled it. */
export interface QuizReviewMistake {
  optionId: string | null
  errorCode: string | null
  errorName: string | null
  microSkillCode: string | null
  microSkillName: string | null
  skillCode: string | null
  rewatch: QuizReviewRewatch | null
}

export interface QuizReviewQuestion {
  questionId: string
  sequence: number
  questionText: string
  questionType?: string
  imageUrl: string | null
  categoryId: string | null
  categoryName: string | null
  explanation: string | null
  options: QuizReviewOption[]
  selectedOptionId: string | null
  selectedOptionIds?: string[] | null
  answered: boolean
  correct: boolean
  /** Only on a question answered wrong or left blank, when the system knows what to go back to. */
  mistake?: QuizReviewMistake | null
}

export interface QuizReview {
  attemptId: string
  quizId: string
  quizTitle: string
  totalQuestions: number
  correctCount: number
  overallPercentage: number
  questions: QuizReviewQuestion[]
}

export async function getQuiz(quizId: string): Promise<QuizDetail> {
  const response = await request<QuizDetail>(
    `/api/v1/assessments/quizzes/${encodeURIComponent(quizId)}`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không thể tải bài kiểm tra.')
  return response.data
}

// No request body - the backend decides start-vs-resume and returns
// `resumed` accordingly. Never call this again once inProgressAttemptId
// already exists; navigate straight to that attempt instead.
export async function startQuizAttempt(quizId: string): Promise<StartAttemptResult> {
  const response = await request<StartAttemptResult>(
    `/api/v1/assessments/quizzes/${encodeURIComponent(quizId)}/attempts`,
    { method: 'POST', auth: true }
  )
  if (!response.data) throw new Error('Không thể bắt đầu bài kiểm tra.')
  return response.data
}

export async function getAttempt(attemptId: string): Promise<QuizAttemptDetail> {
  const response = await request<QuizAttemptDetail>(
    `/api/v1/assessments/attempts/${encodeURIComponent(attemptId)}`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không thể tải bài làm.')
  return response.data
}

/** Restarts a paused practice run; its deadline moves out by the time spent paused. */
export async function resumeAttempt(attemptId: string): Promise<QuizAttemptDetail> {
  const response = await request<QuizAttemptDetail>(
    `/api/v1/assessments/attempts/${encodeURIComponent(attemptId)}/resume`,
    { method: 'POST', auth: true, guardIdentity: true }
  )
  if (!response.data) throw new Error('Không thể tiếp tục bài làm.')
  return response.data
}

/**
 * Loads an attempt to sit it. Opening a paused practice run is continuing it, so it is resumed
 * first; if another tab resumed it meanwhile, the attempt is simply read again.
 */
export async function openAttempt(attemptId: string): Promise<QuizAttemptDetail> {
  const attempt = await getAttempt(attemptId)
  if (!attempt.paused || attempt.status !== 'IN_PROGRESS') return attempt
  try {
    return await resumeAttempt(attemptId)
  } catch (error) {
    if (error instanceof ApiError && error.code === 'ATTEMPT_NOT_PAUSED') return getAttempt(attemptId)
    throw error
  }
}

/** The questions an attempt covers: a practice run on chosen sections leaves the others out. */
export function questionsInAttempt<T extends { sectionId?: string | null }>(questions: T[], attempt: Pick<QuizAttemptDetail, 'sectionIds'>): T[] {
  const scope = new Set(attempt.sectionIds ?? [])
  return scope.size ? questions.filter((question) => question.sectionId != null && scope.has(question.sectionId)) : questions
}

// Response data is an opaque string per the confirmed contract - callers
// must not derive meaning from it, only from success/failure of the call.
export async function saveAnswer(
  attemptId: string,
  payload: SaveQuizAnswerRequest
): Promise<void> {
  await request<string>(
    `/api/v1/assessments/attempts/${encodeURIComponent(attemptId)}/answers`,
    { method: 'POST', body: payload, auth: true, guardIdentity: true }
  )
}

// The result page reads the persisted score so the same URL also works on reload.
export async function submitAttempt(attemptId: string): Promise<void> {
  await request<unknown>(
    `/api/v1/assessments/attempts/${encodeURIComponent(attemptId)}/submit`,
    { method: 'POST', auth: true, guardIdentity: true }
  )
}

export async function getAttemptReview(attemptId: string): Promise<QuizReview> {
  const response = await request<QuizReview>(
    `/api/v1/assessments/attempts/${encodeURIComponent(attemptId)}/review`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không thể tải kết quả bài kiểm tra.')
  return response.data
}

// ==================================================
// Placement assessment
//
// A placement attempt is still just an "attempt" in the same backend
// resource space as a course quiz attempt - GET/save-answer/submit/review
// all go through the exact same generic endpoints and types above
// (getAttempt, saveAnswer, submitAttempt, getAttemptReview, QuizAttemptDetail,
// QuizReview). Only the test definition and the start/history/result
// endpoints are placement-specific, so that's all that's added below.
// ==================================================

// Same question/option shape as a course quiz (QuizQuestion) - reused as-is.
export interface PlacementTest {
  id: string
  title: string
  description: string | null
  durationMinutes: number
  examFileUrl: string | null
  questions: QuizQuestion[]
}

export async function getPlacementTest(): Promise<PlacementTest> {
  const response = await request<PlacementTest>('/api/v1/assessments/placement', { auth: true })
  if (!response.data) throw new Error('Không thể tải bài kiểm tra đầu vào.')
  return response.data
}

// No request body - same start-or-resume contract as startQuizAttempt.
export async function startPlacementAttempt(): Promise<StartAttemptResult> {
  const response = await request<StartAttemptResult>('/api/v1/assessments/placement/attempts', {
    method: 'POST',
    auth: true,
  })
  if (!response.data) throw new Error('Không thể bắt đầu bài kiểm tra đầu vào.')
  return response.data
}

// Same summary shape as a course quiz's embedded attempts[] (QuizAttemptSummary)
// - reused as-is. Placement's test definition has no embedded attempt
// history/inProgressAttemptId of its own, so this endpoint is how the intro
// screen detects a resumable attempt.
export async function getPlacementAttemptHistory(): Promise<QuizAttemptSummary[]> {
  const response = await request<QuizAttemptSummary[]>(
    '/api/v1/assessments/placement/attempts/me',
    { auth: true }
  )
  return response.data || []
}

export interface PlacementCategoryResult {
  categoryId: string
  categoryName: string
  correctCount: number
  wrongCount: number
  totalCount: number
  score: number
  percentage: number
}

export interface PlacementResult {
  id: string
  totalQuestions: number
  correctCount: number
  wrongCount: number
  score: number
  overallPercentage: number
  timeSpentSeconds: number
  level: string
  weakCategoryId: string | null
  weakCategoryName: string | null
  strongCategoryId: string | null
  strongCategoryName: string | null
  categories: PlacementCategoryResult[]
}

export async function getPlacementResult(): Promise<PlacementResult> {
  const response = await request<PlacementResult>('/api/v1/assessments/results/me', {
    auth: true,
  })
  if (!response.data) throw new Error('Không thể tải kết quả bài kiểm tra đầu vào.')
  return response.data
}
