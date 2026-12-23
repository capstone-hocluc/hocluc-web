import { request } from '../lib/api'
import type { LiveClassRules } from './liveBookingService'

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
  'outsiderMultiplier',
] as const satisfies readonly (keyof LiveClassRules)[]

export interface LiveClassSettings {
  values: LiveClassRules
  source: 'environment' | 'database'
}

const SETTINGS_ENDPOINT = '/api/v1/admin/system-settings/live-classes'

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
