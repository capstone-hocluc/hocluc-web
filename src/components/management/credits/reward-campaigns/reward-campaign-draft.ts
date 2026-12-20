import { instantToLocalDateTimeInput, localDateTimeToInstant } from '../../../../lib/scheduling'
import type {
  RewardCalculation,
  RewardCampaign,
  RewardCampaignInput,
  RewardTrigger,
} from '../../../../services/rewardCampaignService'
import { CALCULATIONS_FOR, isPurchase } from './reward-campaign-labels'

/** How often one student can receive a purchase reward. */
export type RewardLimit = 'FIRST' | 'ONCE' | 'EACH'

/** The dialog's fields as typed: numbers and dates stay text until saved. */
export interface RewardDraft {
  name: string
  trigger: RewardTrigger
  calculation: RewardCalculation
  amount: string
  perVnd: string
  limit: RewardLimit
  minOrderAmount: string
  budget: string
  validDays: string
  startsAt: string
  endsAt: string
  active: boolean
}

const text = (value: number | null) => (value === null ? '' : String(value))

export function draftOf(campaign: RewardCampaign | null): RewardDraft {
  if (!campaign) {
    return {
      name: '',
      trigger: 'COURSE_PURCHASED',
      calculation: 'FIXED',
      amount: '',
      perVnd: '',
      limit: 'FIRST',
      minOrderAmount: '',
      budget: '',
      validDays: '90',
      startsAt: '',
      endsAt: '',
      active: true,
    }
  }
  return {
    name: campaign.name,
    trigger: campaign.trigger,
    calculation: campaign.calculation,
    amount: String(campaign.amount),
    perVnd: text(campaign.perVnd),
    limit: campaign.firstPurchaseOnly ? 'FIRST' : campaign.oncePerStudent ? 'ONCE' : 'EACH',
    minOrderAmount: text(campaign.minOrderAmount),
    budget: text(campaign.budget),
    validDays: String(campaign.validDays),
    startsAt: campaign.startsAt ? instantToLocalDateTimeInput(campaign.startsAt) : '',
    endsAt: campaign.endsAt ? instantToLocalDateTimeInput(campaign.endsAt) : '',
    active: campaign.active,
  }
}

/** A new trigger keeps the calculation only when that trigger can use it. */
export function withTrigger(draft: RewardDraft, trigger: RewardTrigger): RewardDraft {
  const allowed = CALCULATIONS_FOR[trigger]
  return { ...draft, trigger, calculation: allowed.includes(draft.calculation) ? draft.calculation : allowed[0] }
}

const whole = (value: string) => (value.trim() === '' ? null : Number(value))

/** A "YYYY-MM-DDTHH:mm" text in Vietnam time, as an instant. */
function instantOf(value: string): string | null {
  const [day, time] = value.split('T')
  if (!day || !time) return null
  const [hour, minute] = time.split(':').map(Number)
  return localDateTimeToInstant(day, hour, minute)
}

/** The request to send, or the first problem a person must fix. */
export function inputOf(draft: RewardDraft): RewardCampaignInput | string {
  const purchase = isPurchase(draft.trigger)
  const amount = whole(draft.amount)
  const perVnd = draft.calculation === 'PER_VND' ? whole(draft.perVnd) : null
  const validDays = whole(draft.validDays)
  if (!draft.name.trim()) return 'Nhập tên chương trình.'
  if (amount === null || !Number.isInteger(amount) || amount < 1) return 'Số thưởng phải là số nguyên lớn hơn 0.'
  if (draft.calculation === 'PERCENT_OF_PACK' && amount > 100) return 'Phần trăm thưởng tối đa là 100.'
  if (draft.calculation === 'PER_VND' && (perVnd === null || perVnd < 1)) return 'Nhập số tiền cho mỗi lần thưởng.'
  if (validDays === null || !Number.isInteger(validDays) || validDays < 1 || validDays > 3650)
    return 'Hạn dùng phải từ 1 đến 3650 ngày.'
  const startsAt = instantOf(draft.startsAt)
  const endsAt = instantOf(draft.endsAt)
  if (startsAt && endsAt && endsAt <= startsAt) return 'Thời điểm kết thúc phải sau thời điểm bắt đầu.'
  return {
    name: draft.name.trim(),
    trigger: draft.trigger,
    calculation: draft.calculation,
    amount,
    perVnd,
    firstPurchaseOnly: purchase && draft.limit === 'FIRST',
    oncePerStudent: !purchase || draft.limit !== 'EACH',
    minOrderAmount: purchase ? whole(draft.minOrderAmount) : null,
    budget: whole(draft.budget),
    validDays,
    startsAt,
    endsAt,
    active: draft.active,
  }
}
