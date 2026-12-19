import type { CreditServiceValues } from '../../../services/creditSettingsService'
export const creditFields: {
  key: keyof CreditServiceValues
  label: string
  min?: number
  max: number
}[] = [
  { key: 'mentorQuestionPrice', label: 'Hỏi Mentor (Star)', max: 1000000 },
  { key: 'aiSolvePrice', label: 'Giải ảnh bằng AI (Star)', max: 1000000 },
  { key: 'defaultHoldTtlSeconds', label: 'Hạn giữ mặc định (giây)', max: 316224000 },
  { key: 'mentorReplyWindowSeconds', label: 'Hạn trả lời Mentor (giây)', max: 316224000 },
  { key: 'aiSolveHoldTtlSeconds', label: 'Hạn giải AI (giây)', max: 316224000 },
  { key: 'holdSweepMs', label: 'Chu kỳ hoàn Star (mili giây)', min: 1000, max: 86400000 },
  { key: 'holdSweepBatch', label: 'Số lượt hoàn mỗi đợt', min: 1, max: 10000 },
  { key: 'maxImageBytes', label: 'Ảnh giải AI tối đa (byte)', min: 1, max: 104857600 },
]
