import { request } from '../lib/api'

export interface TeacherCourseStudent {
  studentId: string
  fullName: string
  avatarUrl: string | null
  enrolledAt: string
  progressPercentage: number | null
}

interface TeacherCourseStudentsPage {
  content: TeacherCourseStudent[]
  totalPages: number
}

export async function getTeacherCourseStudents(courseId: string, page: number) {
  const { data } = await request<TeacherCourseStudentsPage>(
    `/api/v1/teacher/courses/${encodeURIComponent(courseId)}/students?page=${page}&size=20`,
    { auth: true }
  )
  if (!data) throw new Error('Không nhận được danh sách học viên.')
  return data
}
