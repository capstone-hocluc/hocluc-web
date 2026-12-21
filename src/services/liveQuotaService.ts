import { ApiError, request } from '../lib/api'
import type { ConsoleLiveClass } from './liveClassService'

/** One teacher's share of a quota, as a manager sets it. */
export interface QuotaTeacherShare {
  teacherId: string
  name: string
  weeklySessions: number
}

export interface QuotaWeekCount {
  scheduled: number
  qualified: number
}

/** A weekly quota for one subject of one course phase. */
export interface LiveQuota {
  id: string
  courseId: string
  courseTitle: string
  phaseId: string
  phaseName: string
  phaseSequence: number
  subjectId: string
  subjectName: string
  /** yyyy-MM-dd; `endsOn` is null when the quota has no end. */
  startsOn: string
  endsOn: string | null
  active: boolean
  weeklyTotal: number
  teachers: QuotaTeacherShare[]
  thisWeek: QuotaWeekCount
  nextWeek: { scheduled: number }
}

export interface CreateLiveQuotaRequest {
  courseId: string
  phaseId: string
  subjectId: string
  startsOn: string
  endsOn?: string | null
  teachers: Array<{ teacherId: string; weeklySessions: number }>
}

export interface UpdateLiveQuotaRequest {
  startsOn: string
  endsOn?: string | null
  teachers: Array<{ teacherId: string; weeklySessions: number }>
}

export interface LiveQuotaOptions {
  phases: Array<{ id: string; name: string; sequence: number }>
  subjects: Array<{ id: string; name: string }>
}

export interface EligibleTeacher {
  teacherId: string
  name: string
  email: string
}

/** The signed-in teacher's own share of one active quota. */
export interface TeacherLiveQuota {
  quotaId: string
  courseId: string
  courseTitle: string
  phaseId: string
  phaseName: string
  subjectId: string
  subjectName: string
  startsOn: string
  endsOn: string | null
  myWeeklySessions: number
  weeklyTotal: number
  weeklyCap: number
  thisWeek: { mine: number; all: number; qualifiedMine: number }
}

/** A slot the teacher cannot book into: the quota's course, or the teacher's own classes anywhere. */
export interface TeacherBusySlot {
  liveClassId: string
  startTime: string
  endTime: string
  subjectName: string | null
  teacherName: string
  mine: boolean
}

export interface CreateTeacherLiveSessionRequest {
  quotaId: string
  startTime: string
  durationMinutes: number
  title: string
  description?: string | null
  repeatWeeks?: 1
  makeupForId: string
}

export interface UpdateTeacherLiveSessionRequest {
  startTime?: string
  durationMinutes?: number
  title?: string
  description?: string | null
}

export interface TeacherKpiQuota {
  quotaId: string
  courseTitle: string
  phaseName: string
  subjectName: string
  target: number
  scheduled: number
  qualified: number
}

export interface TeacherPendingMakeup {
  liveClassId: string
  title: string
  startTime: string
  makeupDueAt: string | null
  overdue: boolean
}

export interface TeacherLiveKpi {
  weekStart: string
  /** Exclusive: the next Monday. */
  weekEnd: string
  target: number
  scheduled: number
  qualified: number
  absent: number
  lateCancels: number
  /** Null when no student has answered the survey. */
  helpfulRate: number | null
  feedbackCount: number
  quotas: TeacherKpiQuota[]
  pendingMakeups: TeacherPendingMakeup[]
}

export interface ManagerKpiTeacher {
  teacherId: string
  name: string
  target: number
  scheduled: number
  qualified: number
  absent: number
  lateCancels: number
  helpfulRate: number | null
  feedbackCount: number
  pendingMakeups: number
}

export interface ManagerKpiNextWeek {
  quotaId: string
  courseTitle: string
  phaseName: string
  subjectName: string
  target: number
  scheduled: number
  missing: number
}

export interface ManagerLiveKpi {
  from: string
  to: string
  teachers: ManagerKpiTeacher[]
  nextWeek: ManagerKpiNextWeek[]
}

/** Where a booking error is reported: the field it concerns, or the form when none fits. */
export type BookingErrorField = 'quota' | 'start' | 'duration' | 'makeup' | 'form'

/**
 * The backend's own order, so the message lands where the teacher can act on it.
 * `ZOOM_*` codes are shared with the timetable wizard; their wording is in liveClassService.
 */
export const BOOKING_ERROR_FIELDS: Record<string, BookingErrorField> = {
  LIVE_QUOTA_NOT_FOUND: 'quota',
  LIVE_QUOTA_NOT_ASSIGNED: 'quota',
  LIVE_SESSION_DURATION_INVALID: 'duration',
  LIVE_SESSION_MAKEUP_INVALID: 'makeup',
  LIVE_SESSION_OUTSIDE_QUOTA: 'start',
  LIVE_SESSION_TOO_SOON: 'start',
  LIVE_CLASS_OVERLAPPING: 'start',
  LIVE_SESSION_WEEKLY_CAP: 'start',
  ZOOM_HOST_UNAVAILABLE: 'start',
  TEACHER_ZOOM_ACCOUNT_MISSING: 'form',
  LIVE_CLASS_NOT_FOUND: 'form',
  NOT_LIVE_CLASS_TEACHER: 'form',
  LIVE_CLASS_STATUS_INVALID: 'form',
  LIVE_QUOTA_INVALID: 'form',
  LIVE_PLAN_MANAGED: 'form',
  LIVE_SESSION_MANAGER_ASSIGNED: 'form',
  TEACHER_DOCUMENTS_INCOMPLETE: 'form',
}

export const BOOKING_ERROR_MESSAGES: Record<string, string> = {
  LIVE_QUOTA_NOT_FOUND: 'Chỉ tiêu này không còn.',
  LIVE_QUOTA_NOT_ASSIGNED: 'Bạn không được giao chỉ tiêu này.',
  LIVE_SESSION_DURATION_INVALID: 'Thời lượng không hợp lệ.',
  LIVE_SESSION_MAKEUP_INVALID: 'Buổi bù này đã được đặt hoặc không còn chờ.',
  LIVE_SESSION_OUTSIDE_QUOTA: 'Ngày này nằm ngoài thời hạn của chỉ tiêu.',
  LIVE_SESSION_TOO_SOON: 'Phải đặt trước ít nhất số ngày quy định.',
  LIVE_CLASS_OVERLAPPING: 'Bạn đã có buổi dạy vào giờ này.',
  LIVE_SESSION_WEEKLY_CAP: 'Tuần này đã đủ số buổi tối đa của môn.',
  ZOOM_HOST_UNAVAILABLE: 'Tài khoản Zoom của bạn đang có lớp khác vào giờ này.',
  TEACHER_ZOOM_ACCOUNT_MISSING: 'Bạn chưa kết nối tài khoản Zoom.',
  LIVE_CLASS_NOT_FOUND: 'Không tìm thấy buổi học.',
  NOT_LIVE_CLASS_TEACHER: 'Buổi học này không phải của bạn.',
  LIVE_CLASS_STATUS_INVALID: 'Buổi học ở trạng thái này không thay đổi được nữa.',
  LIVE_QUOTA_INVALID: 'Dữ liệu gửi lên không hợp lệ.',
  LIVE_CLASS_TOO_EARLY: 'Chưa đến giờ mở lớp.',
}

/**
 * Codes whose server message already says what is wrong — a named teacher who cannot teach the
 * subject, a total over the weekly cap, the allowed duration range, a course whose shared live plan
 * took the booking over — so it is shown as it is.
 */
const SERVER_MESSAGE_CODES = new Set([
  'LIVE_QUOTA_INVALID',
  'LIVE_SESSION_DURATION_INVALID',
  'LIVE_PLAN_MANAGED',
  'LIVE_SESSION_MANAGER_ASSIGNED',
  'TEACHER_DOCUMENTS_INCOMPLETE',
])

function serverMessage(error: unknown): string {
  if (!(error instanceof ApiError) || !error.code || !SERVER_MESSAGE_CODES.has(error.code))
    return ''
  return error.message || ''
}

export function bookingErrorField(error: unknown): BookingErrorField {
  const code = (error as { code?: string } | null)?.code
  return (code && BOOKING_ERROR_FIELDS[code]) || 'form'
}

export function bookingErrorMessage(error: unknown, fallback: string): string {
  const fromServer = serverMessage(error)
  if (fromServer) return fromServer
  const code = (error as { code?: string } | null)?.code
  return (code && BOOKING_ERROR_MESSAGES[code]) || fallback
}

/** What a manager sees when a quota cannot be saved. */
export const QUOTA_ERROR_MESSAGES: Record<string, string> = {
  COURSE_NOT_FOUND: 'Không tìm thấy khóa học.',
  NOT_A_MAIN_COURSE: 'Chỉ khóa học chính mới đặt được chỉ tiêu.',
  COURSE_PHASE_NOT_FOUND: 'Không tìm thấy giai đoạn này.',
  CATEGORY_NOT_FOUND: 'Không tìm thấy môn học này.',
  LIVE_QUOTA_EXISTS: 'Môn này ở giai đoạn này đã có chỉ tiêu.',
  LIVE_QUOTA_INVALID: 'Chỉ tiêu không hợp lệ.',
  LIVE_QUOTA_NOT_FOUND: 'Không tìm thấy chỉ tiêu.',
}

export function quotaErrorMessage(error: unknown, fallback: string): string {
  const fromServer = serverMessage(error)
  if (fromServer) return fromServer
  const code = (error as { code?: string } | null)?.code
  return (code && QUOTA_ERROR_MESSAGES[code]) || fallback
}

export async function listLiveQuotas(courseId?: string): Promise<LiveQuota[]> {
  const query = courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''
  const response = await request<LiveQuota[]>(`/api/v1/live-quotas${query}`, { auth: true })
  return response.data ?? []
}

export async function createLiveQuota(body: CreateLiveQuotaRequest): Promise<LiveQuota> {
  const response = await request<LiveQuota>('/api/v1/live-quotas', {
    method: 'POST',
    auth: true,
    body,
  })
  if (!response.data) throw new Error('Không tạo được chỉ tiêu.')
  return response.data
}

export async function updateLiveQuota(
  quotaId: string,
  body: UpdateLiveQuotaRequest
): Promise<LiveQuota> {
  const response = await request<LiveQuota>(`/api/v1/live-quotas/${encodeURIComponent(quotaId)}`, {
    method: 'PUT',
    auth: true,
    body,
  })
  if (!response.data) throw new Error('Không lưu được chỉ tiêu.')
  return response.data
}

export async function setLiveQuotaActive(quotaId: string, active: boolean): Promise<LiveQuota> {
  const response = await request<LiveQuota>(
    `/api/v1/live-quotas/${encodeURIComponent(quotaId)}/${active ? 'activate' : 'deactivate'}`,
    { method: 'POST', auth: true }
  )
  if (!response.data) throw new Error('Không đổi được trạng thái chỉ tiêu.')
  return response.data
}

export async function getLiveQuotaOptions(courseId: string): Promise<LiveQuotaOptions> {
  const response = await request<LiveQuotaOptions>(
    `/api/v1/live-quotas/options?courseId=${encodeURIComponent(courseId)}`,
    { auth: true }
  )
  return response.data ?? { phases: [], subjects: [] }
}

export async function getEligibleTeachers(subjectId: string): Promise<EligibleTeacher[]> {
  const response = await request<EligibleTeacher[]>(
    `/api/v1/live-quotas/eligible-teachers?subjectId=${encodeURIComponent(subjectId)}`,
    { auth: true }
  )
  return response.data ?? []
}

export async function getMyLiveQuotas(): Promise<TeacherLiveQuota[]> {
  const response = await request<TeacherLiveQuota[]>('/api/v1/teacher/live-quotas', { auth: true })
  return response.data ?? []
}

export async function getMyBusySlots(params: {
  from: string
  to: string
  quotaId?: string
}): Promise<TeacherBusySlot[]> {
  const search = new URLSearchParams({ from: params.from, to: params.to })
  if (params.quotaId) search.set('quotaId', params.quotaId)
  const response = await request<TeacherBusySlot[]>(
    `/api/v1/teacher/live-sessions/busy?${search.toString()}`,
    { auth: true }
  )
  return response.data ?? []
}

/** One class per weekly occurrence, in date order. */
export async function createTeacherLiveSession(
  body: CreateTeacherLiveSessionRequest
): Promise<ConsoleLiveClass[]> {
  const response = await request<ConsoleLiveClass[]>('/api/v1/teacher/live-sessions', {
    method: 'POST',
    auth: true,
    body,
  })
  return response.data ?? []
}

export async function updateTeacherLiveSession(
  liveClassId: string,
  body: UpdateTeacherLiveSessionRequest
): Promise<ConsoleLiveClass> {
  const response = await request<ConsoleLiveClass>(
    `/api/v1/teacher/live-sessions/${encodeURIComponent(liveClassId)}`,
    { method: 'PATCH', auth: true, body }
  )
  if (!response.data) throw new Error('Không dời được buổi học.')
  return response.data
}

export async function cancelTeacherLiveSession(
  liveClassId: string,
  reason?: string
): Promise<ConsoleLiveClass> {
  const response = await request<ConsoleLiveClass>(
    `/api/v1/teacher/live-sessions/${encodeURIComponent(liveClassId)}/cancel`,
    { method: 'POST', auth: true, body: { reason: reason || null } }
  )
  if (!response.data) throw new Error('Không hủy được buổi học.')
  return response.data
}

export async function getTeacherLiveKpi(week?: string): Promise<TeacherLiveKpi> {
  const query = week ? `?week=${encodeURIComponent(week)}` : ''
  const response = await request<TeacherLiveKpi>(`/api/v1/teacher/live-kpi${query}`, { auth: true })
  if (!response.data) throw new Error('Không tải được chỉ số dạy.')
  return response.data
}

export async function getManagerLiveKpi(params: {
  from: string
  to: string
  courseId?: string
}): Promise<ManagerLiveKpi> {
  const search = new URLSearchParams({ from: params.from, to: params.to })
  if (params.courseId) search.set('courseId', params.courseId)
  const response = await request<ManagerLiveKpi>(`/api/v1/live-kpi?${search.toString()}`, {
    auth: true,
  })
  if (!response.data) throw new Error('Không tải được KPI giảng viên.')
  return response.data
}
