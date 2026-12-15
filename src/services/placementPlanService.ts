import { request } from '../lib/api'

export type PlacementPlanStatus = 'NO_PLACEMENT_EXAM' | 'NOT_TAKEN' | 'READY'
export type PlacementStepStatus = 'OWNED' | 'TO_BUY' | 'NO_COURSE'
export type PlacementLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'

export interface PlacementPlanQuiz {
  quizId: string
  title: string
  durationMinutes: number | null
  attemptsUsed: number
  maxAttempts: number
  locked: boolean
  lockReason: string | null
  inProgressAttemptId: string | null
}

export interface PlacementSubjectScore {
  categoryId: string
  categoryName: string
  correctCount: number
  totalCount: number
  percentage: number
  level: PlacementLevel
  needsWork: boolean
  fewQuestions: boolean
}

export interface PlacementSitting {
  resultId: string
  quizId: string
  quizTitle: string
  takenAt: string
  overallPercentage: number
  level: PlacementLevel
  autoSubmitted: boolean
  subjects: PlacementSubjectScore[]
}

export interface PlacementCourseOption {
  courseId: string
  title: string
  imageUrl: string | null
  categoryId: string | null
  categoryName: string | null
  price: number
  owned: boolean
  purchasable: boolean
  broaderSubject: boolean
  matchedWeakSkillNames: string[]
}

export interface PlacementStep {
  order: number
  categoryId: string
  categoryName: string
  percentage: number
  status: PlacementStepStatus
  course: PlacementCourseOption | null
  alternatives: PlacementCourseOption[]
}

export interface PlacementBundleCoverage {
  categoryId: string
  categoryName: string
  courseId: string
  courseTitle: string
  /** Null when the course is not sold on its own. */
  price: number | null
  replacesChosenCourse: boolean
}

export interface PlacementBundle {
  courseId: string
  title: string
  imageUrl: string | null
  courseType: 'MAIN' | 'SECTION'
  price: number
  covers: PlacementBundleCoverage[]
  separatePrice: number
  /** price - separatePrice: negative when the bundle is cheaper. */
  difference: number
  extraCourseTitles: string[]
  ownedCourseTitles: string[]
  notSoldSeparatelyTitles: string[]
  recommended: boolean
}

export interface PlacementPlan {
  status: PlacementPlanStatus
  placementQuiz: PlacementPlanQuiz | null
  result: PlacementSitting | null
  steps: PlacementStep[]
  bundles: PlacementBundle[]
  separateTotal: number
  currency: 'VND'
}

export async function getPlacementPlan(): Promise<PlacementPlan> {
  const response = await request<PlacementPlan>('/api/v1/learning/placement-plan/me', { auth: true })
  if (!response.data) throw new Error('Không thể tải lộ trình từ bài kiểm tra đầu vào.')
  return response.data
}
