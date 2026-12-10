import { request } from '../lib/api'

/**
 * A roadmap track the administrator sets up (Dài hạn, Tiêu chuẩn, Nước rút đợt 2...). Only a
 * roadmap (MAIN course) has one; `roundNo` limits the exam sittings it can prepare for.
 */
export interface CourseTrack {
  id: string
  name: string
  /** The exam round the track prepares for; null takes any round. */
  roundNo: number | null
  /** Hidden tracks stay on their roadmaps but cannot be given to new ones. */
  active: boolean
  sortOrder: number
  courseCount: number
  updatedAt: string
}

export interface SaveCourseTrackRequest {
  name: string
  roundNo: number | null
  active: boolean
  expectedUpdatedAt?: string
}

const PATH = '/api/v1/course-tracks'

async function requireData<T>(
  path: string,
  fallback: string,
  options?: Parameters<typeof request<T>>[1]
): Promise<T> {
  const response = await request<T>(path, { auth: true, ...options })
  if (!response.data) throw new Error(fallback)
  return response.data
}

export function getCourseTracks(): Promise<CourseTrack[]> {
  return requireData(PATH, 'Không thể tải hướng lộ trình.')
}

export function saveCourseTrack(
  id: string | null,
  payload: SaveCourseTrackRequest
): Promise<CourseTrack> {
  return id
    ? requireData(`${PATH}/${encodeURIComponent(id)}`, 'Không thể lưu hướng lộ trình.', {
        method: 'PUT',
        body: payload,
      })
    : requireData(PATH, 'Không thể tạo hướng lộ trình.', { method: 'POST', body: payload })
}

export function deleteCourseTrack(id: string): Promise<void> {
  return request<void>(`${PATH}/${encodeURIComponent(id)}`, { auth: true, method: 'DELETE' }).then(
    () => undefined
  )
}

/** "Đợt 2", or "Bất kỳ đợt nào" when the track takes any round. */
export function trackRoundLabel(roundNo: number | null): string {
  return roundNo == null ? 'Bất kỳ đợt nào' : `Đợt ${roundNo}`
}
