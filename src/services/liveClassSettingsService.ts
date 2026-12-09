import { request } from '../lib/api'

/** Every live-class number the backend enforces; the same shape comes from the rules and the settings endpoints. */
export interface LiveClassRules {
  /** Days ahead a teacher must book, move or cancel a class. */
  bookingLeadDays: number
  /** Minutes before the start after which a student can no longer book. */
  bookingCloseMinutes: number
  /** Hours before the start in which a student may still cancel free of charge. */
  studentCancelHours: number
  /** Seats per class; 0 means no limit. */
  maxSeats: number
  /** Booked seats a class needs to keep its Star. */
  minBookings: number
  /** Star for a seat booked ahead. */
  bookPrice: number
  /** Star for walking into a live class. */
  walkInPrice: number
  /** Weekly classes a quota gets when nobody splits it. */
  defaultWeeklyQuota: number
  /** Weekly classes at most for one subject of one phase. */
  weeklyCap: number
  minDurationMinutes: number
  maxDurationMinutes: number
  /** Minutes before the start a class can be opened. */
  openBeforeMinutes: number
  /** Minutes after the start with no opening that make the teacher absent. */
  absentAfterMinutes: number
  /** Days an absence or a late cancel gives the teacher to book a make-up. */
  makeupDays: number
  /** Below this share of the class taught, the Star go back. */
  refundBelowPercent: number
  /** Minutes late a teacher may open a class and still count as qualified. */
  kpiMaxLateMinutes: number
  /** Share of the class a teacher must teach for it to count as qualified. */
  kpiMinTaughtPercent: number
  /** Days after a class in which a student may still answer the survey. */
  feedbackDays: number
}

export const LIVE_CLASS_RULE_KEYS = [
  'bookingLeadDays',
  'bookingCloseMinutes',
  'studentCancelHours',
  'maxSeats',
  'minBookings',
  'bookPrice',
  'walkInPrice',
  'defaultWeeklyQuota',
  'weeklyCap',
  'minDurationMinutes',
  'maxDurationMinutes',
  'openBeforeMinutes',
  'absentAfterMinutes',
  'makeupDays',
  'refundBelowPercent',
  'kpiMaxLateMinutes',
  'kpiMinTaughtPercent',
  'feedbackDays',
] as const satisfies readonly (keyof LiveClassRules)[]

export interface LiveClassSettings {
  values: LiveClassRules
  source: 'environment' | 'database'
}

const RULES_ENDPOINT = '/api/v1/live-classes/rules'
const SETTINGS_ENDPOINT = '/api/v1/admin/system-settings/live-classes'

/** The rules any signed-in account may read: the teacher's booking form is built from them. */
export async function getLiveClassRules(): Promise<LiveClassRules> {
  const response = await request<LiveClassRules>(RULES_ENDPOINT, { auth: true })
  if (!response.data) throw new Error('Không tải được quy định lớp trực tuyến.')
  return response.data
}

export async function getLiveClassSettings(): Promise<LiveClassSettings> {
  const response = await request<LiveClassSettings>(SETTINGS_ENDPOINT, { auth: true })
  if (!response.data) throw new Error('Không tải được cấu hình lớp trực tuyến.')
  return response.data
}

export async function saveLiveClassSettings(values: LiveClassRules): Promise<LiveClassSettings> {
  const response = await request<LiveClassSettings>(SETTINGS_ENDPOINT, {
    auth: true,
    method: 'PUT',
    body: values,
  })
  if (!response.data) throw new Error('Không lưu được cấu hình lớp trực tuyến.')
  return response.data
}
