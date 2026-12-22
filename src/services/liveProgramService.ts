import { ApiError, request } from '../lib/api'
import { getErrorMessage } from '../lib/errors'
import type { DayOfWeek } from '../types/scheduling'

/**
 * The weekly live program: a series name, an inclusive date range in Vietnam time, and one to seven
 * weekly rows of subject, weekday, time and teacher. The backend repeats the rows every week inside
 * the range, prices each seat and assigns the teachers directly, with no claim step. Manager,
 * Administrator and Staff may call it; nothing here is stored, so the screen owns the pattern.
 */

/** One weekly row. Weekdays are distinct; subjects may repeat. */
export interface LiveProgramSessionInput {
  dayOfWeek: DayOfWeek
  /** HH:mm */
  startTime: string
  /** HH:mm */
  endTime: string
  subjectId: string
  teacherId: string
  /** Optional; the series name is the title prefix when it is missing. */
  title?: string
}

export interface LiveProgramRequest {
  /** 1..200, the title prefix and the series of every generated class. */
  seriesName: string
  /** yyyy-MM-dd, inclusive */
  startDate: string
  /** yyyy-MM-dd, inclusive */
  endDate: string
  /** 1..7 weekly rows, chosen by the manager. */
  sessions: LiveProgramSessionInput[]
}

/** FREE, or why the teacher of the row cannot take it. BUSY blocks a manual pick too. */
export type LiveProgramAvailability = 'FREE' | 'BUSY' | 'NOT_DECLARED' | 'OUTSIDE_FREE_TIME'
export type LiveProgramConflict = 'NONE' | 'TEACHER_OVERLAP' | 'HOST_OVERLAP'

export interface LiveProgramTeacherOption {
  teacherId: string
  name: string
  primary: boolean
  availability: LiveProgramAvailability
  conflict: LiveProgramConflict
  selectable: boolean
}

/** One generated occurrence of the repetition. */
export interface LiveProgramSession {
  /** 1-based position in this answer. */
  index: number
  /** yyyy-MM-dd */
  date: string
  /** HH:mm */
  start: string
  /** HH:mm */
  end: string
  /** ISO instant */
  startTime: string
  /** ISO instant */
  endTime: string
  /** yyyy-MM-dd, the Monday of the week this occurrence falls in */
  weekStart: string
  subjectId: string
  subjectName: string
  teacherId: string
  teacherName: string
  title: string
  /** A Vietnamese sentence, or null. */
  attention: string | null
  /** Ready-made Vietnamese sentences; empty means the row can be created. */
  errors: string[]
  /** Set only in a create answer, on a row that was created. */
  liveClassId: string | null
  /** Only the teacher of this row: a standalone session has no assigned-teacher list. */
  teacherOptions: LiveProgramTeacherOption[]
}

/** One week of the repetition: what is due, what this answer plans, what is still missing. */
export interface LiveProgramCoverage {
  weekStart: string
  weekEnd: string
  target: number
  planned: number
  missing: number
}

export interface LiveProgramPreview {
  unplaced?: { subjectId: string; subjectName: string; weekStart: string; weekEnd: string; count: number; reason: string }[]
  sessions: LiveProgramSession[]
  coverage: LiveProgramCoverage[]
  /** Plain Vietnamese sentences, printed as they are. */
  warnings: string[]
  canCreate: boolean
  rejectedCount: number
  /** Star for a student who bought any paid course. */
  memberPrice: number
  /** Star for one who bought none: the member price times two. */
  outsiderPrice: number
}

export async function proposeLiveProgram(body: {
  seriesName: string
  startDate: string
  endDate: string
  subjectIds: string[]
  slots: { dayOfWeek: DayOfWeek; startTime: string; endTime: string }[]
  /** Each weekly session with the time chosen for it; the backend then proposes only the day and teacher. */
  sessions?: { subjectId: string; startTime: string; endTime: string }[]
}): Promise<LiveProgramPreview> {
  const response = await request<LiveProgramPreview>('/api/v1/live-programs/propose', {
    method: 'POST', auth: true, body,
  })
  if (!response.data) throw new Error('Không đề xuất được lịch live.')
  return response.data
}

export interface LiveProgramCreateRequest extends LiveProgramRequest {
  /** One new UUID per click on create; a retry of the same batch reuses it unchanged. */
  requestId: string
}

export interface LiveProgramCreateResult extends LiveProgramPreview {
  createdCount: number
  /** True when this requestId was already processed: the stored first answer, nothing created twice. */
  replayed: boolean
}

/** An active teacher who may teach the subject: GET /api/v1/live-quotas/eligible-teachers?subjectId=. */
export interface EligibleTeacher {
  teacherId: string
  name: string
  email: string
}

/**
 * The teachers one row may use. The backend filters ACTIVE teachers by their TEACH scope on the
 * subject (LiveQuotaService.eligibleTeachers), so the picker never offers a teacher the preview
 * would then refuse. Zoom readiness is not filtered: these rooms are Video SDK rooms inside HocLuc.
 */
export async function getEligibleTeachers(subjectId: string): Promise<EligibleTeacher[]> {
  const response = await request<EligibleTeacher[]>(
    `/api/v1/live-quotas/eligible-teachers?subjectId=${encodeURIComponent(subjectId)}`,
    { auth: true }
  )
  return response.data ?? []
}

export async function previewLiveProgram(body: LiveProgramRequest): Promise<LiveProgramPreview> {
  const response = await request<LiveProgramPreview>('/api/v1/live-programs/preview', {
    method: 'POST',
    auth: true,
    body,
  })
  if (!response.data) throw new Error('Không xem trước được lịch live hàng tuần.')
  return response.data
}

export async function createLiveProgram(body: LiveProgramCreateRequest): Promise<LiveProgramCreateResult> {
  const response = await request<LiveProgramCreateResult>('/api/v1/live-programs/sessions', {
    method: 'POST',
    auth: true,
    body,
  })
  if (!response.data) throw new Error('Không tạo được các buổi live.')
  return response.data
}

const CODE_MESSAGES: Record<string, string> = {
  LIVE_PROGRAM_REQUEST_REUSED:
    'Mã yêu cầu này đã được dùng cho một danh sách buổi khác. Hãy xem trước lại rồi tạo lần nữa.',
}

/** The backend's messages are Vietnamese and meant to be printed as they are. */
export function liveProgramErrorMessage(error: unknown, fallback = 'Không thực hiện được thao tác.'): string {
  if (error instanceof ApiError) {
    const fieldMessages = error.errors ? Object.values(error.errors).filter(Boolean) : []
    if (fieldMessages.length) return fieldMessages.join(' · ')
    if (error.code && CODE_MESSAGES[error.code]) return CODE_MESSAGES[error.code]
    if (error.message) return error.message
  }
  return getErrorMessage(error) || fallback
}

/** True when the answer may have been lost, so a retry has to reuse the same requestId. */
export function isLostLiveProgramAnswer(error: unknown): boolean {
  if (error instanceof ApiError) return error.status >= 500 || error.status === 408 || error.status === 429
  return true
}
