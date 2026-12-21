import type { CourseStatus, CourseType } from '../../../services/courseAdminService'
import type { StatusTone } from '../../console/status'
/** The two ways a course is sold; each admin-made course kind picks one. */
export const COURSE_TYPE_LABELS: Record<CourseType, string> = {
  MAIN: 'Lộ trình theo đợt thi',
  SECTION: 'Khóa lẻ',
}

/** What people call a course's kind: its admin-made kind, or the selling way for a course without one. */
export function courseKindName(course: { courseType: CourseType; labelName?: string | null }): string {
  return course.labelName || COURSE_TYPE_LABELS[course.courseType]
}
export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  DRAFT: 'Nháp',
  PUBLISHED: 'Đang bán',
  ARCHIVED: 'Lưu trữ',
}
// Draft and archived are quiet (grey); a course on sale is green.
export const COURSE_STATUS_TONES: Record<CourseStatus, StatusTone> = {
  DRAFT: 'neutral',
  PUBLISHED: 'success',
  ARCHIVED: 'neutral',
}
export function movedIds(ids: string[], index: number, direction: -1 | 1): string[] {
  const next = [...ids]
  const target = index + direction
  if (target >= 0 && target < next.length) [next[index], next[target]] = [next[target], next[index]]
  return next
}
export type CourseMutation = (
  resource: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body?: unknown
) => Promise<boolean>
export type CourseRemoval = (resource: string, label: string) => void
