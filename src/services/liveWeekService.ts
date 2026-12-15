import { ApiError, request } from '../lib/api'
import { getErrorMessage } from '../lib/errors'

export interface SlotInput {
  dayOfWeek: number
  startTime: string
  durationMinutes: number
}

export interface SlotTemplate extends SlotInput {
  id: string
}

export interface WeekSummary {
  weekStart: string
  weekEnd: string
  status: 'OPEN' | 'PUBLISHED'
  openedAt: string
  publishedAt: string | null
  autoPublishAt: string
  priorityUntil: string
  needed: number
  claimed: number
}

export interface OpenableWeek {
  weekStart: string
  weekEnd: string
  claimDeadline: string
}

export interface SlotCell {
  slotId: string
  date: string
  startTime: string
  durationMinutes: number
  classId?: string | null
  teacherId?: string | null
  teacherName?: string | null
  mine: boolean
  state: 'FREE' | 'TAKEN' | 'MINE' | 'PAST_LEAD'
}

export interface GridQuota {
  quotaId: string
  courseTitle: string
  phaseName: string
  subjectName: string
  cells: SlotCell[]
}

export interface QuotaColumn extends GridQuota {
  needed: number
  claimed: number
  teachers: {
    teacherId: string
    name: string
    avatarUrl: string | null
    weeklySessions: number
    claimed: number
  }[]
}

export interface WeekBoard {
  week: WeekSummary
  quotas: QuotaColumn[]
}

export interface TeacherWeek {
  week: WeekSummary
  canClaimNow: boolean
  waitReason?: string | null
  quotas: (GridQuota & { mySessions: number; myClaimed: number })[]
}

const slots = '/api/v1/live-slots'
const weeks = '/api/v1/live-weeks'
const teacherWeeks = '/api/v1/teacher/live-weeks'

async function liveGridRequest<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: object
): Promise<T> {
  const response = await request<T>(path, { method, body, auth: true })
  if (response.data == null) throw new Error('Máy chủ không trả về dữ liệu lớp trực tuyến.')
  return response.data
}

export function liveGridError(error: unknown) {
  return error instanceof ApiError && error.message ? error.message : getErrorMessage(error)
}

export const liveSlotsApi = {
  list: () => liveGridRequest<SlotTemplate[]>(slots),
  create: (body: SlotInput) => liveGridRequest<SlotTemplate>(slots, 'POST', body),
  update: (id: string, body: SlotInput) =>
    liveGridRequest<SlotTemplate>(`${slots}/${encodeURIComponent(id)}`, 'PUT', body),
  remove: async (id: string) => {
    await request(`${slots}/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })
  },
}

export const managerWeeksApi = {
  list: () => liveGridRequest<WeekSummary[]>(weeks),
  listOpenable: async () => {
    try {
      return await liveGridRequest<OpenableWeek[]>(`${weeks}/openable`)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  },
  open: (weekStart: string) => liveGridRequest<WeekSummary>(weeks, 'POST', { weekStart }),
  get: (weekStart: string) =>
    liveGridRequest<WeekBoard>(`${weeks}/${encodeURIComponent(weekStart)}`),
  assign: (weekStart: string, body: { quotaId: string; slotId: string; teacherId: string }) =>
    liveGridRequest<WeekBoard>(`${weeks}/${encodeURIComponent(weekStart)}/assign`, 'POST', body),
  remove: (weekStart: string, classId: string) =>
    liveGridRequest<WeekBoard>(
      `${weeks}/${encodeURIComponent(weekStart)}/classes/${encodeURIComponent(classId)}`,
      'DELETE'
    ),
  publish: (weekStart: string) =>
    liveGridRequest<WeekBoard>(`${weeks}/${encodeURIComponent(weekStart)}/publish`, 'POST'),
}

export const teacherWeeksApi = {
  list: async () =>
    (await liveGridRequest<WeekSummary[]>(teacherWeeks)).filter((week) => week.status === 'OPEN'),
  get: (weekStart: string) =>
    liveGridRequest<TeacherWeek>(`${teacherWeeks}/${encodeURIComponent(weekStart)}`),
  claim: (weekStart: string, body: { quotaId: string; slotId: string; title?: string }) =>
    liveGridRequest<TeacherWeek>(
      `${teacherWeeks}/${encodeURIComponent(weekStart)}/claims`,
      'POST',
      body
    ),
  release: (weekStart: string, classId: string) =>
    liveGridRequest<TeacherWeek>(
      `${teacherWeeks}/${encodeURIComponent(weekStart)}/claims/${encodeURIComponent(classId)}`,
      'DELETE'
    ),
}
