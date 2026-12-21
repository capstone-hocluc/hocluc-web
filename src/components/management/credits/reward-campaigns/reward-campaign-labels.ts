import { CREDIT_UNIT } from '../../../../lib/credits'
import type { RewardCalculation, RewardCampaign, RewardTrigger } from '../../../../services/rewardCampaignService'
import type { StatusTone } from '../../../console/status'
import { formatVnd } from '../../crud/crud-format'

export const TRIGGER_LABELS: Record<RewardTrigger, string> = {
  ACCOUNT_ACTIVATED: 'Đăng ký tài khoản',
  COURSE_PURCHASED: 'Mua khóa học',
  CREDIT_PACK_PURCHASED: `Mua gói ${CREDIT_UNIT}`,
}

export const CALCULATION_LABELS: Record<RewardCalculation, string> = {
  FIXED: `Số ${CREDIT_UNIT} cố định`,
  PER_VND: 'Theo số tiền đã trả',
  PERCENT_OF_PACK: `Phần trăm ${CREDIT_UNIT} của gói`,
}

/** The calculations a trigger can use, the same rule the server applies. */
export const CALCULATIONS_FOR: Record<RewardTrigger, RewardCalculation[]> = {
  ACCOUNT_ACTIVATED: ['FIXED'],
  COURSE_PURCHASED: ['FIXED', 'PER_VND'],
  CREDIT_PACK_PURCHASED: ['FIXED', 'PERCENT_OF_PACK'],
}

export const isPurchase = (trigger: RewardTrigger) => trigger !== 'ACCOUNT_ACTIVATED'

type Rule = Pick<RewardCampaign, 'calculation' | 'amount' | 'perVnd'>

/** What one grant gives, as the student would read it. */
export function rewardRule({ calculation, amount, perVnd }: Rule): string {
  if (calculation === 'PER_VND') return `+${amount} ${CREDIT_UNIT} mỗi ${formatVnd(perVnd)}`
  if (calculation === 'PERCENT_OF_PACK') return `+${amount}% ${CREDIT_UNIT} của gói`
  return `+${amount} ${CREDIT_UNIT}`
}

/** How often one student can receive it. */
export function rewardLimit(campaign: Pick<RewardCampaign, 'trigger' | 'firstPurchaseOnly' | 'oncePerStudent'>): string {
  if (campaign.firstPurchaseOnly) return 'Chỉ lần mua đầu tiên'
  if (campaign.oncePerStudent || !isPurchase(campaign.trigger)) return 'Mỗi học viên một lần'
  return 'Mỗi đơn hàng'
}

export function campaignState(campaign: RewardCampaign, now = Date.now()): { label: string; tone: StatusTone } {
  if (!campaign.active) return { label: 'Đã tắt', tone: 'neutral' }
  if (campaign.budget !== null && campaign.grantedTotal >= campaign.budget) return { label: 'Hết ngân sách', tone: 'warning' }
  if (campaign.running) return { label: 'Đang chạy', tone: 'success' }
  if (campaign.startsAt && new Date(campaign.startsAt).getTime() > now) return { label: 'Chưa bắt đầu', tone: 'info' }
  return { label: 'Đã kết thúc', tone: 'neutral' }
}
