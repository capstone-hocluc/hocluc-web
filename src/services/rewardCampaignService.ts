import { request } from '../lib/api'

/** What a student does that a campaign rewards. */
export type RewardTrigger = 'ACCOUNT_ACTIVATED' | 'COURSE_PURCHASED' | 'CREDIT_PACK_PURCHASED'

/** How a campaign works out its Stars: a fixed amount, an amount per VND paid, or a percent of the pack. */
export type RewardCalculation = 'FIXED' | 'PER_VND' | 'PERCENT_OF_PACK'

export interface RewardCampaign {
  id: string
  name: string
  trigger: RewardTrigger
  calculation: RewardCalculation
  amount: number
  perVnd: number | null
  firstPurchaseOnly: boolean
  oncePerStudent: boolean
  minOrderAmount: number | null
  budget: number | null
  grantedTotal: number
  grantedCount: number
  validDays: number
  startsAt: string | null
  endsAt: string | null
  active: boolean
  /** Switched on and within its dates now. */
  running: boolean
  createdAt: string
}

export interface RewardCampaignInput {
  name: string
  trigger: RewardTrigger
  calculation: RewardCalculation
  amount: number
  perVnd: number | null
  firstPurchaseOnly: boolean
  oncePerStudent: boolean
  minOrderAmount: number | null
  budget: number | null
  validDays: number
  startsAt: string | null
  endsAt: string | null
  active: boolean
}

/** A running pack offer the student can still get. */
export interface RewardOffer {
  id: string
  name: string
  trigger: RewardTrigger
  calculation: RewardCalculation
  amount: number
  perVnd: number | null
  minOrderAmount: number | null
  /** Stars the campaign can still grant; null when it has no budget. */
  remainingBudget: number | null
  endsAt: string | null
}

const endpoint = '/api/v1/admin/reward-campaigns'
const one = (id: string) => `${endpoint}/${encodeURIComponent(id)}`

export const rewardCampaignService = {
  async list(): Promise<RewardCampaign[]> {
    const response = await request<RewardCampaign[]>(endpoint, { auth: true })
    return response.data ?? []
  },

  async create(input: RewardCampaignInput): Promise<RewardCampaign> {
    const response = await request<RewardCampaign>(endpoint, { method: 'POST', auth: true, body: input })
    if (!response.data) throw new Error('Không tạo được chương trình.')
    return response.data
  },

  async update(id: string, input: RewardCampaignInput): Promise<RewardCampaign> {
    const response = await request<RewardCampaign>(one(id), { method: 'PUT', auth: true, body: input })
    if (!response.data) throw new Error('Không lưu được chương trình.')
    return response.data
  },

  async setActive(id: string, active: boolean): Promise<RewardCampaign> {
    const response = await request<RewardCampaign>(`${one(id)}/active`, { method: 'PATCH', auth: true, body: { active } })
    if (!response.data) throw new Error('Không đổi được trạng thái.')
    return response.data
  },

  /** The student's running pack offers, for the bonus label on each pack. */
  async packOffers(): Promise<RewardOffer[]> {
    const response = await request<RewardOffer[]>('/api/v1/rewards/pack-offers', { auth: true })
    return response.data ?? []
  },
}
