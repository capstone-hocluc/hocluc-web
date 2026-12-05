import type { CreditValues } from '../../../services/creditSettingsService'
export const creditFields: {
  key: Exclude<keyof CreditValues, 'milestones'>
  label: string
  min?: number
  max: number
}[] = [
  { key: 'mentorQuestionPrice', label: 'Hỏi Mentor (coin)', max: 1000000 },
  { key: 'liveClassPrice', label: 'Vào lớp trực tiếp (coin)', max: 1000000 },
  { key: 'aiSolvePrice', label: 'Giải ảnh bằng AI (coin)', max: 1000000 },
  { key: 'freezePrice', label: 'Bảo vệ chuỗi (coin)', max: 1000000 },
  { key: 'dailyReward', label: 'Thưởng mỗi ngày (coin)', max: 1000000 },
  { key: 'monthlyCap', label: 'Giới hạn thưởng tháng (coin)', max: 1000000 },
  { key: 'bonusTtlSeconds', label: 'Hạn coin thưởng (giây)', max: 316224000 },
  { key: 'maxFreezes', label: 'Số lần bảo vệ tối đa', max: 1000 },
  { key: 'practicePassPercentage', label: 'Điểm đạt luyện tập (%)', max: 100 },
  { key: 'defaultHoldTtlSeconds', label: 'Hạn giữ mặc định (giây)', max: 316224000 },
  { key: 'mentorReplyWindowSeconds', label: 'Hạn trả lời Mentor (giây)', max: 316224000 },
  { key: 'aiSolveHoldTtlSeconds', label: 'Hạn giải AI (giây)', max: 316224000 },
  { key: 'holdSweepMs', label: 'Chu kỳ hoàn coin (mili giây)', min: 1000, max: 86400000 },
  { key: 'holdSweepBatch', label: 'Số lượt hoàn mỗi đợt', min: 1, max: 10000 },
  { key: 'maxImageBytes', label: 'Ảnh giải AI tối đa (byte)', min: 1, max: 104857600 },
]
