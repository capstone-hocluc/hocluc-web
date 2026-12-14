import { request } from '../lib/api'

export type OutcomeCheckpointKind = 'ENTRY' | 'MID' | 'END' | 'CURRENT'
export type OutcomeStatus = 'ACHIEVED' | 'IN_PROGRESS' | 'NOT_ASSESSED'

export interface OutcomeCheckpoint {
  key: string
  kind: OutcomeCheckpointKind
  label: string
  at: string
}

export interface OutcomePoint {
  checkpointKey: string
  mastery: number | null
  assessedSkillCount: number
}

export interface OutcomeReviewLesson {
  lessonId: string
  lessonTitle: string
  courseId: string
  chapterTitle: string | null
  completed: boolean
}

export interface StudentOutcome {
  outcomeId: string
  courseId: string
  courseTitle: string
  code: string
  description: string
  skillCount: number
  points: OutcomePoint[]
  status: OutcomeStatus
  reviewLessons: OutcomeReviewLesson[]
}

export interface StudentOutcomeProgress {
  courseId: string
  courseTitle: string
  passThreshold: number
  checkpoints: OutcomeCheckpoint[]
  outcomes: StudentOutcome[]
  summary: { achievedCount: number; totalCount: number }
}

export interface ClassOutcomeSummary {
  outcomeId: string
  courseId: string
  courseTitle: string
  code: string
  description: string
}

export interface ClassOutcomeCell {
  outcomeId: string
  entry: number | null
  current: number | null
}

export interface ClassOutcomeStudent {
  studentId: string
  fullName: string
  cells: ClassOutcomeCell[]
}

export interface ClassOutcomeProgress {
  courseId: string
  passThreshold: number
  outcomes: ClassOutcomeSummary[]
  students: ClassOutcomeStudent[]
  averages: ClassOutcomeCell[]
}

async function data<T>(path: string, message: string): Promise<T> {
  const response = await request<T>(path, { auth: true })
  if (!response.data) throw new Error(message)
  return response.data
}

export function getMyOutcomeProgress(courseId: string) {
  return data<StudentOutcomeProgress>(
    `/api/v1/learning/courses/${encodeURIComponent(courseId)}/outcome-progress/me`,
    'Không thể tải tiến bộ theo chuẩn đầu ra.'
  )
}

export function getClassOutcomeProgress(courseId: string) {
  return data<ClassOutcomeProgress>(
    `/api/v1/learning/courses/${encodeURIComponent(courseId)}/outcome-progress`,
    'Không thể tải tiến bộ lớp theo chuẩn đầu ra.'
  )
}
