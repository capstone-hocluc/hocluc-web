import { request } from '../lib/api'
import type { CourseType } from './courseAdminService'

/**
 * A kind of course an administrator defines (Lộ trình, Khóa chuyên đề, Thi thử...). Every course has
 * one, and its selling way (`courseType`) decides how the course runs.
 */
export interface CourseLabel {
  id: string
  name: string
  /** MAIN: a roadmap towards an exam sitting; SECTION: a course sold on its own. Fixed once created. */
  courseType: CourseType
  /** Hidden labels stay on their courses but cannot be given to new ones. */
  active: boolean
  sortOrder: number
  courseCount: number
  updatedAt: string
}

export interface SaveCourseLabelRequest {
  name: string
  /** Read only when the kind is created. */
  courseType?: CourseType
  active: boolean
  expectedUpdatedAt?: string
}

const PATH = '/api/v1/course-labels'

async function requireData<T>(path: string, fallback: string, options?: Parameters<typeof request<T>>[1]): Promise<T> {
  const response = await request<T>(path, { auth: true, ...options })
  if (!response.data) throw new Error(fallback)
  return response.data
}

export function getCourseLabels(): Promise<CourseLabel[]> {
  return requireData(PATH, 'Không thể tải loại khóa.')
}

export function saveCourseLabel(id: string | null, payload: SaveCourseLabelRequest): Promise<CourseLabel> {
  return id
    ? requireData(`${PATH}/${encodeURIComponent(id)}`, 'Không thể lưu loại khóa.', { method: 'PUT', body: payload })
    : requireData(PATH, 'Không thể tạo loại khóa.', { method: 'POST', body: payload })
}

export function deleteCourseLabel(id: string): Promise<void> {
  return request<void>(`${PATH}/${encodeURIComponent(id)}`, { auth: true, method: 'DELETE' }).then(() => undefined)
}
