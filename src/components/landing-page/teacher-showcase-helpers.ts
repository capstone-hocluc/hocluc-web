import type { FeaturedTeacher, FeaturedTeacherCourse } from '../../services/teacherService'
import { SUBJECTS, subjectFor, type SubjectStyle } from './course-subjects'

export type TeacherShowcaseVariant = 1 | 2 | 3 | 4 | 5

// Sau khi chốt một phương án ở bước nghiệm thu, giữ lại component tương ứng và xóa bốn phương án còn lại cùng helper này.
export const DEFAULT_TEACHER_VARIANT: TeacherShowcaseVariant = 3
export const TEACHER_VARIANT_PARAM = 'gv'

const SUBJECT_ORDER = new Map(SUBJECTS.map((subject, index) => [subject.key, index]))

export function parseTeacherVariant(search: string): TeacherShowcaseVariant {
  const raw = new URLSearchParams(search).get(TEACHER_VARIANT_PARAM)
  if (raw === '1' || raw === '2' || raw === '3' || raw === '4' || raw === '5') {
    return Number(raw) as TeacherShowcaseVariant
  }
  return DEFAULT_TEACHER_VARIANT
}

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

export interface TeacherSubjectGroup {
  subject: SubjectStyle
  teachers: FeaturedTeacher[]
  courses: FeaturedTeacherCourse[]
}

export function groupTeachersBySubject(teachers: FeaturedTeacher[]): TeacherSubjectGroup[] {
  const groups = new Map<string, TeacherSubjectGroup>()

  for (const teacher of teachers) {
    const subject = teacherPrimarySubject(teacher)
    let group = groups.get(subject.key)
    if (!group) {
      group = { subject, teachers: [], courses: [] }
      groups.set(subject.key, group)
    }
    group.teachers.push(teacher)

    const seenCourses = new Set(group.courses.map((course) => course.id))
    for (const course of teacher.courses) {
      if (seenCourses.has(course.id)) continue
      const courseSubject = course.subject ? subjectFor(course.subject).key : 'chung'
      if (subject.key === 'chung' || courseSubject === subject.key) {
        seenCourses.add(course.id)
        group.courses.push(course)
      }
    }
  }

  for (const group of groups.values()) {
    const seen = new Set(group.courses.map((course) => course.id))
    for (const teacher of group.teachers) {
      for (const course of teacher.courses) {
        if (!seen.has(course.id)) {
          seen.add(course.id)
          group.courses.push(course)
        }
      }
    }
  }

  return [...groups.values()].sort(
    (a, b) =>
      (SUBJECT_ORDER.get(a.subject.key) ?? SUBJECTS.length) -
        (SUBJECT_ORDER.get(b.subject.key) ?? SUBJECTS.length) ||
      a.subject.label.localeCompare(b.subject.label, 'vi')
  )
}
