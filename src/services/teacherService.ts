import { request } from '../lib/api'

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
  yearsOfExperience?: number | null
  bio?: string | null
  highlights: string[]
  subjects: string[]
  courses: FeaturedTeacherCourse[]
}

export async function getFeaturedTeachers() {
  return request<FeaturedTeacher[]>('/api/v1/teachers/featured')
}
