import { request } from '../lib/api'
import type { PublicTeacherProfile } from './teacherDocumentService'

export interface FeaturedTeacherCourse {
  id: string
  title: string
  imageUrl?: string | null
  subject?: string | null
  courseType?: 'MAIN' | 'SECTION' | string | null
}

export interface FeaturedTeacher {
  id: string
  name: string
  avatarUrl?: string | null
  portraitUrl?: string | null
  title?: string | null
  bio?: string | null
  highlights: string[]
  subjects: string[]
  courses: FeaturedTeacherCourse[]
}

export async function getFeaturedTeachers() {
  return request<FeaturedTeacher[]>('/api/v1/teachers/featured')
}

export async function getTeacherProfile(teacherId: string) {
  return request<PublicTeacherProfile>(`/api/v1/teachers/${encodeURIComponent(teacherId)}`)
}
