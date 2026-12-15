import type { FeaturedTeacher } from '../../services/teacherService'
import { subjectFor, type SubjectStyle } from './course-subjects'

export function courseHref(courseId: string): string {
  return `/courses/${encodeURIComponent(courseId)}`
}

export function formatExperience(years?: number | null): string | null {
  if (typeof years !== 'number' || !Number.isFinite(years) || years <= 0) return null
  return `${Math.trunc(years)} năm kinh nghiệm`
}

export function teacherInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'GV'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function teacherPrimarySubject(teacher: FeaturedTeacher): SubjectStyle {
  return subjectFor(teacher.subjects?.[0])
}
