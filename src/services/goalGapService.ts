import { request } from '../lib/api'

export type GoalTargetScoreSource = 'SELF' | 'MAJOR_REFERENCE' | 'NONE'
export type GoalEstimateSource = 'PLACEMENT' | 'NONE'

export interface GoalGap {
  targetExam: string | null
  targetExamYear: number | null
  targetUniversityName: string | null
  targetMajorName: string | null
  targetScore: number | null
  targetScoreSource: GoalTargetScoreSource
  scaleMax: number
  estimatedScore: number | null
  estimateSource: GoalEstimateSource
  estimatedAt: string | null
  level: string | null
  gap: number | null
  examDate: string | null
  daysLeft: number | null
}

export async function getGoalGap(): Promise<GoalGap> {
  const response = await request<GoalGap>('/api/v1/learning/goal-gap/me', { auth: true })
  if (!response.data) throw new Error('Không thể tải khoảng cách tới mục tiêu của bạn.')
  return response.data
}
