import { request } from '../lib/api'
import type { StudentProfile, UserProfile } from './userService'
import type { EnrollmentStatus, EnrollmentType } from './enrollmentAdminService'

/** Teachers read the classes they teach; staff, managers and administrators read every course. */
export type CourseStudentScope = 'teacher' | 'admin'

export interface CourseStudent {
  studentId: string
  fullName: string
  avatarUrl: string | null
  /** Staff only; always null for teachers. */
  email: string | null
  enrolledAt: string
  progressPercentage: number | null
}

interface CourseStudentsPage {
  content: CourseStudent[]
  totalPages: number
  totalElements: number
}

export interface CourseStudentChapterProgress {
  courseId: string
  courseTitle: string
  chapterId: string
  title: string
  lessonCount: number
  completedLessonCount: number
}

export interface CourseStudentQuizResult {
  quizId: string
  title: string
  type: string
  attemptCount: number
  bestPercentage: number | null
  lastPercentage: number | null
  passed: boolean
  lastSubmittedAt: string | null
}

export interface CourseStudentCompetencySubject {
  categoryId: string
  categoryName: string
  correctCount: number
  totalCount: number
  percentage: number | null
}

export interface CourseStudentCompetency {
  examCount: number
  overallPercentage: number | null
  level: string | null
  weakCategoryName: string | null
  strongCategoryName: string | null
  categories: CourseStudentCompetencySubject[]
  pendingExams: { quizId: string; quizTitle: string }[]
}

type TeacherStudentAccount = Pick<UserProfile,
  'firstName' | 'lastName' | 'displayName' | 'bio' | 'status' | 'timezone' | 'language' | 'lastLoginAt' | 'createdAt' | 'updatedAt'
> & { studentProfile?: Omit<StudentProfile, 'address'> }

export interface CourseStudentProfile {
  account?: TeacherStudentAccount | null
  studentId: string
  fullName: string
  avatarUrl: string | null
  email: string | null
  courseId: string
  courseTitle: string
  enrollment: {
    status: EnrollmentStatus
    type: EnrollmentType | null
    enrolledAt: string | null
    startedAt: string | null
    completedAt: string | null
    expiresAt: string | null
  }
  progress: {
    lessonCount: number
    completedLessonCount: number
    percentage: number
    lastActivityAt: string | null
  }
  chapters: CourseStudentChapterProgress[]
  quizzes: CourseStudentQuizResult[]
  /** MAIN courses only. */
  competency: CourseStudentCompetency | null
}

const base = (scope: CourseStudentScope, courseId: string) =>
  `/api/v1/${scope}/courses/${encodeURIComponent(courseId)}/students`

export async function getCourseStudents(scope: CourseStudentScope, courseId: string, page: number) {
  const { data } = await request<CourseStudentsPage>(`${base(scope, courseId)}?page=${page}&size=20`, {
    auth: true,
  })
  if (!data) throw new Error('Không nhận được danh sách học viên.')
  return data
}

export async function getCourseStudentProfile(
  scope: CourseStudentScope,
  courseId: string,
  studentId: string
) {
  const { data } = await request<CourseStudentProfile>(
    `${base(scope, courseId)}/${encodeURIComponent(studentId)}`,
    { auth: true }
  )
  if (!data) throw new Error('Không nhận được hồ sơ học tập.')
  return data
}
