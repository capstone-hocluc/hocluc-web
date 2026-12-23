import { ApiError, request } from '../lib/api'
import { getErrorMessage } from '../lib/errors'
import type { LiveSeatKind, LiveSeatState } from './liveClassService'

/** Every live-class setting, as the backend applies it. */
export interface LiveClassRules {
  bookingLeadDays: number
  bookingCloseMinutes: number
  studentCancelHours: number
  bookPrice: number
  walkInPrice: number
  defaultWeeklyQuota: number
  weeklyCap: number
  minDurationMinutes: number
  maxDurationMinutes: number
  openBeforeMinutes: number
  absentAfterMinutes: number
  makeupDays: number
  refundBelowPercent: number
  kpiMaxLateMinutes: number
  kpiMinTaughtPercent: number
  minBookings: number
  maxSeats: number
  feedbackDays: number
  /** What a student who never bought a paid course pays for a class no course owns, as a multiple. */
  outsiderMultiplier: number
}

/** The student's own seat after booking it or giving it up. */
export interface LiveBookingResult {
  liveClassId: string
  kind: LiveSeatKind | null
  state: LiveSeatState | null
  amount: number
  paidAt: string | null
  cancelledAt: string | null
  existing: boolean
  balance: number
}

export interface LiveFeedbackResult {
  liveClassId: string
  helpful: boolean
}

export async function getLiveClassRules(): Promise<LiveClassRules> {
  const response = await request<LiveClassRules>('/api/v1/live-classes/rules', { auth: true })
  if (!response.data) throw new Error('Không tải được quy định lớp học trực tuyến.')
  return response.data
}

/** Holds bookPrice Star for a seat; charges them only when the class is really taught. */
export async function bookLiveClass(liveClassId: string): Promise<LiveBookingResult> {
  const response = await request<LiveBookingResult>(
    `/api/v1/live-classes/${encodeURIComponent(liveClassId)}/booking`,
    { method: 'POST', auth: true }
  )
  if (!response.data) throw new Error('Không đặt được chỗ cho buổi học này.')
  return response.data
}

/** Gives a booked seat up and releases the held Star. */
export async function cancelLiveBooking(liveClassId: string): Promise<LiveBookingResult> {
  const response = await request<LiveBookingResult>(
    `/api/v1/live-classes/${encodeURIComponent(liveClassId)}/booking`,
    { method: 'DELETE', auth: true }
  )
  if (!response.data) throw new Error('Không hủy được chỗ của buổi học này.')
  return response.data
}

export async function sendLiveClassFeedback(
  liveClassId: string,
  helpful: boolean
): Promise<LiveFeedbackResult> {
  const response = await request<LiveFeedbackResult>(
    `/api/v1/live-classes/${encodeURIComponent(liveClassId)}/feedback`,
    { method: 'PUT', auth: true, body: { helpful } }
  )
  if (!response.data) throw new Error('Không gửi được đánh giá buổi học.')
  return response.data
}

const LIVE_ACTION_ERRORS: Record<string, string> = {
  LIVE_CLASS_NOT_FOUND: 'Không tìm thấy buổi học.',
  LIVE_CLASS_STATUS_INVALID: 'Buổi học đã thay đổi trạng thái. Hãy tải lại danh sách.',
  LIVE_CLASS_BOOKING_CLOSED: 'Đã hết hạn đặt chỗ cho buổi học này.',
  LIVE_CLASS_FULL: 'Buổi học này đã kín chỗ.',
  LIVE_CLASS_ACCESS_ENDS_BEFORE: 'Quyền học của bạn kết thúc trước buổi học này.',
  LIVE_CLASS_BOOKING_CANCEL_CLOSED: 'Đã quá hạn hủy chỗ cho buổi học này.',
  LIVE_CLASS_NOT_ADMITTED: 'Bạn chưa có chỗ trong buổi học này.',
  LIVE_CLASS_NOT_STARTED: 'Buổi học chưa bắt đầu.',
  LIVE_CLASS_FEEDBACK_NOT_ALLOWED: 'Không thể đánh giá buổi học này nữa.',
  COURSE_NOT_PURCHASED: 'Bạn chưa mua khóa học này.',
}

/** The Vietnamese message for a seat, join or feedback error; the server's own message otherwise. */
export function liveActionErrorMessage(error: unknown, fallback: string): string {
  const code = error instanceof ApiError ? error.code : undefined
  if (code && LIVE_ACTION_ERRORS[code]) return LIVE_ACTION_ERRORS[code]
  const message = getErrorMessage(error)
  return message || fallback
}
