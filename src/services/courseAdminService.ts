import { request } from '../lib/api'
import type { ExamSessionSummary } from './examYearService'
import type { CourseEntryLevel } from './courseService'

export type CourseType = 'MAIN' | 'SECTION'
export type CourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
/** NONE: not sent. PENDING: waiting for a reviewer. REJECTED: sent back, `reviewNote` says why. */
export type CourseReviewState = 'NONE' | 'PENDING' | 'REJECTED'
export interface CourseAdmin {
  id: string
  courseType: CourseType
  title: string
  slug: string
  description: string | null
  shortIntroduction: string | null
  imageUrl: string | null
  videoUrl: string | null
  categoryId: string | null
  categoryName: string | null
  /** The administrator's course label (Thi thử, Luyện đề...); null for none. */
  labelId: string | null
  labelName: string | null
  status: CourseStatus
  paid: boolean
  price: number | null
  /** Study time the author states, in minutes. */
  estimatedDurationMinutes?: number | null
  /** MAIN only: the roadmap track the administrator set up (Dài hạn, Nước rút đợt 2…). */
  trackId: string | null
  trackName: string | null
  startDate: string | null
  endDate: string | null
  targetExam: string | null
  examSessionDate: string | null
  /** MAIN only: entry level and target score of the roadmap course. */
  entryLevel?: CourseEntryLevel | null
  targetScore?: number | null
  /** The exam sitting a MAIN course prepares for (absent on older backends). */
  examSession?: ExamSessionSummary | null
  /** Every sitting the course prepares for, earliest first. */
  examSessions?: ExamSessionSummary[]
  publishedAt: string | null
  updatedAt: string
  reviewState: CourseReviewState
  reviewNote: string | null
  reviewRequestedByName: string | null
  reviewRequestedAt: string | null
  reviewedByName: string | null
  reviewedAt: string | null
  /** True when the signed-in user may approve and put the course on sale (absent on older backends). */
  canReview?: boolean
  studentCount?: number | null
  primaryInstructor?: boolean | null
  phases: CourseAdminPhase[]
  sections: CourseAdminSection[]
  instructors: CourseAdminInstructor[]
}
export interface CourseAdminPhase {
  id: string
  name: string
  description: string | null
  sequence: number
  updatedAt: string
}
/** A course in this roadmap, with the cover, subject and label the public pages show for it. */
export interface CourseAdminSection {
  phaseId: string | null
  id: string
  sectionCourseId: string
  title: string
  status: CourseStatus
  sequence: number
  imageUrl?: string | null
  categoryId?: string | null
  categoryName?: string | null
  labelName?: string | null
}
export interface CourseAdminInstructor {
  id: string
  instructorId: string
  name: string
  primaryInstructor: boolean
  displayOrder: number
  avatarUrl: string | null
}
export interface CourseAdminPage {
  content: CourseAdmin[]
  pageNumber: number
  pageSize: number
  totalElements: number
  totalPages: number
  last: boolean
}
export interface CourseQuery {
  query?: string
  type?: CourseType
  status?: CourseStatus
  categoryId?: string
  labelId?: string
  reviewState?: CourseReviewState
  page?: number
  size?: number
}
export type SaveCourseRequest = Pick<
  CourseAdmin,
  | 'courseType'
  | 'title'
  | 'description'
  | 'shortIntroduction'
  | 'imageUrl'
  | 'videoUrl'
  | 'categoryId'
  | 'labelId'
  | 'paid'
  | 'price'
  | 'estimatedDurationMinutes'
  | 'trackId'
  | 'startDate'
  | 'endDate'
  | 'targetExam'
  | 'examSessionDate'
  | 'entryLevel'
  | 'targetScore'
> & {
  slug?: string
  /** MAIN only: the sitting the course prepares for; the exam date then comes from it. */
  examSessionIds?: string[]
  expectedUpdatedAt?: string
}

const path = (id?: string) => `/api/v1/admin/courses${id ? `/${encodeURIComponent(id)}` : ''}`
const requireData = <T>(response: { data?: T }): T => {
  if (!response.data) throw new Error('Không nhận được dữ liệu khóa học.')
  return response.data
}
export async function getAdminCourses(query: CourseQuery = {}): Promise<CourseAdminPage> {
  const params = new URLSearchParams()
  Object.entries({ ...query, page: query.page ?? 0, size: query.size ?? 20 }).forEach(
    ([key, value]) => {
      if (value !== undefined && value !== '') params.set(key, String(value))
    }
  )
  return requireData(await request<CourseAdminPage>(`${path()}?${params}`, { auth: true }))
}
export async function getAdminCourse(id: string): Promise<CourseAdmin> {
  return requireData(await request<CourseAdmin>(path(id), { auth: true }))
}
export async function saveAdminCourse(
  id: string | null,
  body: SaveCourseRequest
): Promise<CourseAdmin> {
  return requireData(
    await request<CourseAdmin>(path(id ?? undefined), {
      auth: true,
      method: id ? 'PUT' : 'POST',
      body,
    })
  )
}
export async function changeCourseStatus(
  course: CourseAdmin,
  status: CourseStatus
): Promise<CourseAdmin> {
  return mutateCourse(course.id, 'status', 'PATCH', { status, expectedUpdatedAt: course.updatedAt })
}
/** Staff sends the course to a reviewer; it must already be ready to go on sale. */
export function submitCourseReview(course: CourseAdmin): Promise<CourseAdmin> {
  return mutateCourse(course.id, 'review', 'POST', { expectedUpdatedAt: course.updatedAt })
}
/** A reviewer approves the pending course; it goes on sale. */
export function approveCourseReview(course: CourseAdmin): Promise<CourseAdmin> {
  return mutateCourse(course.id, 'review/approve', 'POST', { expectedUpdatedAt: course.updatedAt })
}
/** A reviewer sends the pending course back; the note is what its author reads. */
export function rejectCourseReview(course: CourseAdmin, note: string): Promise<CourseAdmin> {
  return mutateCourse(course.id, 'review/reject', 'POST', {
    note: note.trim(),
    expectedUpdatedAt: course.updatedAt,
  })
}
export async function deleteAdminCourse(id: string): Promise<void> {
  await request<void>(path(id), { auth: true, method: 'DELETE' })
}
export async function mutateCourse(
  id: string,
  resource: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown
): Promise<CourseAdmin> {
  return requireData(
    await request<CourseAdmin>(`${path(id)}/${resource}`, { auth: true, method, body })
  )
}

export function attachSection(
  courseId: string,
  sectionCourseId: string,
  phaseId: string | null = null
): Promise<CourseAdmin> {
  return mutateCourse(courseId, 'sections', 'POST', { sectionCourseId, phaseId })
}

export function assignSectionPhase(
  courseId: string,
  linkId: string,
  phaseId: string | null
): Promise<CourseAdmin> {
  return mutateCourse(courseId, `sections/${encodeURIComponent(linkId)}/phase`, 'PUT', { phaseId })
}

/** An active teacher a course can be given, with the subjects they may teach. */
export interface CourseTeacherChoice {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  subjects: { id: string; name: string }[]
}

export async function getCourseTeacherChoices(): Promise<CourseTeacherChoice[]> {
  return requireData(
    await request<CourseTeacherChoice[]>(`${path()}/teacher-choices`, { auth: true })
  )
}

/** Adds a teacher to the course, or changes whether they are its main teacher. */
export function putCourseInstructor(
  courseId: string,
  teacherId: string,
  primaryInstructor: boolean,
  displayOrder: number
): Promise<CourseAdmin> {
  return mutateCourse(courseId, `instructors/${encodeURIComponent(teacherId)}`, 'PUT', {
    primaryInstructor,
    displayOrder,
  })
}

export function removeCourseInstructor(courseId: string, teacherId: string): Promise<CourseAdmin> {
  return mutateCourse(courseId, `instructors/${encodeURIComponent(teacherId)}`, 'DELETE')
}
