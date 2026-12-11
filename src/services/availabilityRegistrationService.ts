import { requestSchedulingData } from './schedulingApi'

export interface AvailabilityRound {
  id: string
  startDate: string
  endDate: string
  deadline: string
  status: 'OPEN' | 'CLOSED' | 'EXPIRED'
  total: number
  submitted: number
  sent: number
  failed: number
}
export interface RegisteredSlot { date: string; startTime: string; endTime: string }
export interface AvailabilityRecipient {
  teacherId: string
  teacherName: string
  active: boolean
  submittedAt: string | null
  slots: RegisteredSlot[]
  mailState: string
  lastSentAt: string | null
  mailError: string | null
}
export interface RoundDetail {
  round: AvailabilityRound
  teachers: AvailabilityRecipient[]
  busy: { id: string; teacherId: string; teacherName: string; title: string; startTime: string; endTime: string }[]
}
export interface MyRegistration { round: AvailabilityRound; submittedAt: string | null; slots: RegisteredSlot[] }
const API = '/api/v1/availability-rounds'
const data = <T>(path: string, method = 'GET', body?: unknown) => requestSchedulingData<T>(API + path, { auth: true, method, body }, 'Không thể tải đăng ký lịch rảnh.')
export const getAvailabilityRounds = () => data<AvailabilityRound[]>('')
export const openAvailabilityRound = (body: { requestId: string; startDate: string; endDate: string; deadline: string }) => data<AvailabilityRound>('', 'POST', body)
export const getAvailabilityRound = (id: string) => data<RoundDetail>(`/${encodeURIComponent(id)}`)
export const closeAvailabilityRound = (id: string) => data<AvailabilityRound>(`/${encodeURIComponent(id)}/close`, 'POST')
export const remindAvailabilityRound = (id: string) => data<{ queued: number; skipped: number }>(`/${encodeURIComponent(id)}/remind`, 'POST')
export const getMyAvailabilityRounds = () => data<MyRegistration[]>('/mine')
export const submitAvailabilityRegistration = (id: string, body: { slots: RegisteredSlot[]; noAvailability: boolean; expectedSubmittedAt: string | null }) => data<MyRegistration>(`/${encodeURIComponent(id)}/submission`, 'PUT', body)
