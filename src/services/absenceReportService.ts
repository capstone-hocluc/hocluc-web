import { requestSchedulingData } from './schedulingApi'

export interface AbsenceReport {
  id: string
  liveClassId: string
  classTitle: string
  courseTitle?: string | null
  startTime: string
  teacherName?: string | null
  reason: string
  status: 'PENDING' | 'RESOLVED'
  resolution?: string | null
}

export const getMyAbsenceReports = () => requestSchedulingData<AbsenceReport[]>('/api/v1/teacher/absence-reports', { auth: true }, 'Không tải được báo bận.')
export const getPendingAbsenceReports = () => requestSchedulingData<AbsenceReport[]>('/api/v1/absence-reports', { auth: true }, 'Không tải được báo bận.')
export const reportAbsence = (id: string, reason: string) => requestSchedulingData<AbsenceReport>(`/api/v1/live-classes/${encodeURIComponent(id)}/absence-reports`, { auth: true, method: 'POST', body: { reason } }, 'Không gửi được báo bận.')
export const resolveAbsence = (id: string, resolution: string) => requestSchedulingData<AbsenceReport>(`/api/v1/absence-reports/${encodeURIComponent(id)}/resolve`, { auth: true, method: 'POST', body: { resolution } }, 'Không xử lý được báo bận.')
