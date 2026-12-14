import { request } from '../lib/api'
import type { ExamSessionSummary } from './examYearService'
import type { ConsoleLiveClass } from './liveClassService'

export type CourseEntryLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
export type SuggestedGoalFit = 'REACHES_GOAL' | 'BELOW_GOAL' | 'UNKNOWN'
export type SuggestedLevelFit = 'MATCH' | 'TOO_HARD' | 'TOO_EASY' | 'UNKNOWN'

export interface Course {
  id: string
  title: string
  description?: string
  trackName?: string | null
  /** MAIN for a whole roadmap, SECTION for one part of it bought on its own. */
  courseType?: string
  /** The administrator's course label (Thi thử, Luyện đề...), shown on the card. */
  labelName?: string | null
  startDate?: string
  endDate?: string
  examSessionDate?: string
  /** The exam sitting (Đợt 1/2 of an exam year) it prepares for; absent on SECTION courses. */
  examSession?: ExamSessionSummary | null
  examSessions?: ExamSessionSummary[]
  imageUrl?: string
  price?: number
  targetExam?: string
  // Percentage of the course's own schedule that has elapsed - NOT the
  // student's learning progress. Use MyCourseEnrollment.progressPercentage
  // for that instead.
  elapsedPercentage?: number
  recommended?: boolean
  purchased?: boolean
  /** Average stars over visible reviews (one decimal); null while the course has none. */
  averageRating?: number | null
  reviewCount?: number
  matchedWeakSkillCount?: number | null
  totalWeakSkillCount?: number | null
  matchedWeakSkillNames?: string[] | null
  recommendationReason?: string | null
  /** MAIN only: the entry level and target score the course is built for. */
  entryLevel?: CourseEntryLevel | null
  targetScore?: number | null
  goalFit?: SuggestedGoalFit | null
  levelFit?: SuggestedLevelFit | null
  fitReasons?: string[] | null
}

export interface MyCourseEnrollment {
  course: Course
  enrolledAt?: string
  enrollmentType?: string
  progressPercentage?: number
}

export async function getMyCourses() {
  return request<MyCourseEnrollment[]>('/api/v1/courses/my', { auth: true })
}

// Public course catalog. `optionalAuth` attaches a token when one already
// exists (see createHeaders) so a logged-in student's request also comes
// back with their purchased/recommended flags filled in - but unlike
// `auth`, a 401 here (guest, or the backend not yet treating this route as
// public) must never clear tokens or force-redirect to /login.
export async function getMainCourses() {
  return request<Course[]>('/api/v1/courses/main', { optionalAuth: true })
}

// Same Course shape as /courses/main - backend decides what's suggested
// (e.g. after a placement result); no recommendation logic lives here.
export async function getSuggestedCourses() {
  return request<Course[]>('/api/v1/courses/main/suggested', { auth: true })
}

export interface CourseLesson {
  id: string
  title: string
  description?: string | null
  contentType?: string
  durationSeconds?: number | null
  sequence?: number
  preview?: boolean
  videoUrl?: string | null
  quizCount?: number
  assignmentCount?: number
}

export interface CourseChapter {
  id: string
  title: string
  description?: string
  sequence?: number
  quizCount?: number
  lessons: CourseLesson[]
}

export interface CourseSection {
  sectionCourseId: string
  title: string
  description?: string
  categoryId?: string
  categoryName?: string
  sequence?: number
  chapters: CourseChapter[]
}

export interface CoursePhase {
  id: string | null
  name: string | null
  description?: string | null
  sequence?: number | null
  gifts: GiftCourse[]
  sections: CourseSection[]
}

/** A SECTION course given with a MAIN course; it is studied as a course of its own. */
export interface GiftCourse {
  courseId: string
  phaseId: string | null
  title: string
  description?: string
  categoryId?: string
  categoryName?: string
  labelName?: string | null
  chapterCount: number
  lessonCount: number
  completedLessonCount: number
  progressPercentage?: number | null
}

/** A course learning outcome (CLO), as the public course page shows it. */
export interface CourseOutcomeView {
  id: string
  code: string
  description: string
  sequence: number
  skills: { code: string; name: string | null }[]
}

export interface CourseDetail {
  id: string
  title: string
  slug?: string
  description?: string
  shortIntroduction?: string
  imageUrl?: string
  labelName?: string | null
  videoUrl?: string
  trackName?: string | null
  startDate?: string
  endDate?: string
  examSessionDate?: string
  /** The exam sitting (Đợt 1/2 of an exam year) it prepares for; absent on SECTION courses. */
  examSession?: ExamSessionSummary | null
  examSessions?: ExamSessionSummary[]
  targetExam?: string
  paid?: boolean
  price?: number
  /** Study time the author states, in minutes. */
  estimatedDurationMinutes?: number | null
  purchased?: boolean
  inCart?: boolean
  phaseCount?: number
  sectionCount?: number
  chapterCount?: number
  lessonCount?: number
  quizCount?: number
  totalDurationSeconds?: number
  phases?: CoursePhase[]
  giftCount: number
  /** What a student can do once the course is done (absent on older backends). */
  outcomes?: CourseOutcomeView[]
}

// Public course detail. Same opportunistic-auth rationale as getMainCourses -
// guests can view it, a logged-in student's request also resolves
// purchased/inCart for them.
export async function getCourseDetail(courseId: string) {
  return request<CourseDetail>(`/api/v1/courses/${encodeURIComponent(courseId)}`, {
    optionalAuth: true,
  })
}

export interface CourseStudyQuiz {
  id: string
  type: string
  title: string
  questionCount: number
  durationMinutes: number | null
  maxAttempts: number
  passingPercentage: number | null
  showAnswers: boolean
  attemptsUsed: number
  bestPercentage: number | null
  passed: boolean
  locked: boolean
  lockReason: string | null
  inProgressAttemptId: string | null
}

// Summary returned by GET /courses/{courseId}/exams and used by the existing
// QuizDetail route for the authoritative attempt/availability state.
export interface CourseExamSummary {
  id: string
  type: string
  title: string
  questionCount: number
  durationMinutes: number | null
  maxAttempts: number
  passingPercentage: number | null
  showAnswers: boolean
  availableFrom: string | null
  availableUntil: string | null
  practiceAllowed: boolean
  attemptsUsed: number
  bestPercentage: number | null
  passed: boolean
  locked: boolean
  lockReason: string | null
  inProgressAttemptId: string | null
}

export async function getCourseExams(courseId: string): Promise<CourseExamSummary[]> {
  const response = await request<CourseExamSummary[]>(
    `/api/v1/courses/${encodeURIComponent(courseId)}/exams`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không thể tải danh sách bài thi của khóa học.')
  return response.data
}

export interface CourseStudyLesson {
  id: string
  title: string
  contentType: string
  durationSeconds: number | null
  sequence: number
  preview: boolean
  status: string
  progressPercentage: number
  completedAt: string | null
  quizzes: CourseStudyQuiz[]
}

export interface CourseStudyChapter {
  id: string
  title: string
  sequence: number
  lessonCount: number
  completedLessonCount: number
  completed: boolean
  lessons: CourseStudyLesson[]
  quizzes: CourseStudyQuiz[]
}

export interface CourseStudySection {
  contentSectionId: string | null
  sectionCourseId: string
  title: string
  categoryId?: string | null
  categoryName?: string | null
  sequence: number
  lessonCount: number
  completedLessonCount: number
  progressPercentage: number
  chapters: CourseStudyChapter[]
}

export interface CourseStudyPhase {
  id: string | null
  name: string | null
  description?: string | null
  sequence: number | null
  lessonCount: number
  completedLessonCount: number
  progressPercentage: number
  gifts: GiftCourse[]
  sections: CourseStudySection[]
}

/** A live class on a study page: the seat and settlement fields plus the curriculum extras. */
export interface CourseStudyLiveClass extends ConsoleLiveClass {
  provider?: string | null
  type?: 'COURSE' | 'OVERALL_PRACTICE' | string | null
  seriesName?: string | null
  dayNumber?: number | null
  lessonId?: string | null
  lessonTitle?: string | null
  recordings?: {
    id: string
    recordingUrl: string
    recordingType?: string | null
    fileType?: string | null
  }[]
  joinable: boolean
}

export interface CourseStudy {
  courseId: string
  title: string
  /** MAIN for a roadmap study page, SECTION for one part bought on its own. */
  courseType?: string | null
  trackName?: string | null
  startDate?: string | null
  endDate?: string | null
  totalLessons: number
  completedLessons: number
  progressPercentage: number
  continueLessonId: string | null
  continueLessonTitle: string | null
  continueSectionCourseId: string | null
  nextLiveClass: CourseStudyLiveClass | null
  /** Included by the current BE; optional for older deployments. */
  exams?: CourseExamSummary[]
  placementExams?: CourseExamSummary[]
  showPlacementReminder?: boolean
  phases: CourseStudyPhase[]
}

// Authoritative source for a student's learning state in a course - progress,
// lesson/quiz status, live class and study group. Course Detail's data must
// never be reused as a substitute for this.
export async function getCourseStudy(courseId: string): Promise<CourseStudy> {
  const response = await request<CourseStudy>(
    `/api/v1/courses/${encodeURIComponent(courseId)}/study`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không thể tải nội dung học tập của khóa học.')
  return response.data
}

// Same item shape as CourseStudy.nextLiveClass (CourseStudyLiveClass) -
// reused as-is for next/upcoming/past here instead of a duplicate type.
export interface CourseLiveClasses {
  courseId: string
  courseTitle: string
  next: CourseStudyLiveClass | null
  upcoming: CourseStudyLiveClass[]
  past: CourseStudyLiveClass[]
  /** The course's phases, in sequence order. */
  phases: CourseLivePhase[]
  /** The first phase with published lessons the student has not finished; null when there is none. */
  currentPhaseId: string | null
}

export interface CourseLivePhase {
  id: string
  name: string
  sequence: number
}

export async function getCourseLiveClasses(courseId: string): Promise<CourseLiveClasses> {
  const response = await request<CourseLiveClasses>(
    `/api/v1/courses/${encodeURIComponent(courseId)}/live-classes`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không thể tải lịch học trực tuyến.')
  return response.data
}

export interface LiveClassRecording {
  id: string
  status?: string | null
  urlExpiresAt?: string | null
  recordingUrl?: string | null
}

export async function getLiveClassRecordings(liveClassId: string, signal?: AbortSignal): Promise<LiveClassRecording[]> {
  const response = await request<LiveClassRecording[]>(
    `/api/v1/live-classes/${encodeURIComponent(liveClassId)}/recordings`,
    { auth: true, guardIdentity: true, signal }
  )
  return response.data ?? []
}

export interface CatchUpRecording {
  liveClassId: string
  title: string
  startTime: string
  recordingUrl: string | null
}

export interface SectionOrderItem {
  contentSectionId: string
  title: string
  phaseName: string | null
  sequence: number
  weakSkillCount?: number | null
}

export interface EnrollmentPlan {
  // Known example: NEW_COURSE_FULL_ROADMAP. Not assumed to be the only value.
  branch: string
  message: string | null
  // Course-timeline-elapsed, NOT student lesson/learning progress.
  elapsedPercentage: number | null
  // Same Course shape as /courses/main - reused as-is.
  recommendedCourse: Course | null
  catchUpRecordings: CatchUpRecording[]
  sectionOrder: SectionOrderItem[]
}

export async function getCourseEnrollmentPlan(courseId: string): Promise<EnrollmentPlan> {
  const response = await request<EnrollmentPlan>(
    `/api/v1/courses/${encodeURIComponent(courseId)}/enrollment-plan`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không thể tải lộ trình học.')
  return response.data
}
