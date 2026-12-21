import { request } from '../lib/api'
/** Everything stored in the credits settings row; the streak part is changed on the streak page. */
export interface CreditValues {
  mentorQuestionPrice: number; defaultHoldTtlSeconds: number; holdSweepMs: number; holdSweepBatch: number; mentorReplyWindowSeconds: number
  dailyReward: number; milestones: Record<string, number>; monthlyCap: number; bonusTtlSeconds: number; freezePrice: number; maxFreezes: number; practicePassPercentage: number
  aiSolvePrice: number; maxImageBytes: number; aiSolveHoldTtlSeconds: number
}
/** The part this page saves: service prices and time limits. */
export type CreditServiceValues = Pick<
  CreditValues,
  'mentorQuestionPrice' | 'defaultHoldTtlSeconds' | 'holdSweepMs' | 'holdSweepBatch' | 'mentorReplyWindowSeconds' | 'aiSolvePrice' | 'maxImageBytes' | 'aiSolveHoldTtlSeconds'
>
export interface CreditSettings { values: CreditValues; source: 'environment' | 'database' }
const endpoint = '/api/v1/admin/system-settings/credits'
export function serviceValues(v: CreditServiceValues): CreditServiceValues {
  return {
    mentorQuestionPrice: v.mentorQuestionPrice, defaultHoldTtlSeconds: v.defaultHoldTtlSeconds, holdSweepMs: v.holdSweepMs, holdSweepBatch: v.holdSweepBatch,
    mentorReplyWindowSeconds: v.mentorReplyWindowSeconds, aiSolvePrice: v.aiSolvePrice, maxImageBytes: v.maxImageBytes, aiSolveHoldTtlSeconds: v.aiSolveHoldTtlSeconds,
  }
}
export const creditSettingsService = {
  async get() { const r = await request<CreditSettings>(endpoint, { auth: true }); if (!r.data) throw new Error('Không thể tải cấu hình.'); return r.data },
  async save(values: CreditServiceValues) { const r = await request<CreditSettings>(endpoint, { auth: true, method: 'PUT', body: serviceValues(values) }); if (!r.data) throw new Error('Không thể lưu cấu hình.'); return r.data },
}
