import { request } from '../lib/api'

/** The learning-streak rules; earned Stars last whole days. */
export interface StreakRules {
  dailyReward: number
  /** Day of the streak → Stars granted on reaching it. */
  milestones: Record<string, number>
  monthlyCap: number
  bonusTtlDays: number
  freezePrice: number
  maxFreezes: number
  practicePassPercentage: number
}

export interface StreakLengthBand {
  from: number
  /** Null for the open last band (100 days and more). */
  to: number | null
  students: number
}

export interface StreakStats {
  today: string
  keptToday: number
  alive: number
  longestAlive: number
  lengths: StreakLengthBand[]
  month: {
    streakCredits: number
    streakStudents: number
    rewardCredits: number
    expiredCredits: number
    monthlyCap: number
    studentsAtCap: number
  }
}

const endpoint = '/api/v1/admin/streak'

export const streakAdminService = {
  async rules(): Promise<StreakRules> {
    const response = await request<StreakRules>(`${endpoint}/rules`, { auth: true })
    if (!response.data) throw new Error('Không tải được quy tắc chuỗi.')
    return response.data
  },

  async saveRules(rules: StreakRules): Promise<StreakRules> {
    const response = await request<StreakRules>(`${endpoint}/rules`, { method: 'PUT', auth: true, body: rules })
    if (!response.data) throw new Error('Không lưu được quy tắc chuỗi.')
    return response.data
  },

  async stats(): Promise<StreakStats> {
    const response = await request<StreakStats>(`${endpoint}/stats`, { auth: true })
    if (!response.data) throw new Error('Không tải được số liệu chuỗi.')
    return response.data
  },
}
