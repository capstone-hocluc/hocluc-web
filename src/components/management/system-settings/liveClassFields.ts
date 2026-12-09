import type { LiveClassRules } from '../../../services/liveClassSettingsService'

export interface LiveClassField {
  key: keyof LiveClassRules
  label: string
  min?: number
  max: number
  /** Only for a value whose meaning is not obvious from the label. */
  hint?: string
}

export interface LiveClassFieldGroup {
  title: string
  fields: LiveClassField[]
}

export const liveClassFieldGroups: LiveClassFieldGroup[] = [
  {
    title: 'Đặt chỗ',
    fields: [
      { key: 'bookingLeadDays', label: 'Đặt trước (ngày)', max: 365 },
      { key: 'bookingCloseMinutes', label: 'Đóng đặt chỗ trước giờ học (phút)', max: 10080 },
      { key: 'studentCancelHours', label: 'Học viên được hủy trước (giờ)', max: 720 },
      { key: 'maxSeats', label: 'Số chỗ mỗi buổi', max: 100000, hint: '0 = không giới hạn' },
      { key: 'minBookings', label: 'Số chỗ tối thiểu để giữ Star', max: 100000 },
    ],
  },
  {
    title: 'Giá',
    fields: [
      { key: 'bookPrice', label: 'Đặt trước (Star)', max: 1000000 },
      { key: 'walkInPrice', label: 'Vào thẳng (Star)', max: 1000000 },
    ],
  },
  {
    title: 'Lịch dạy',
    fields: [
      { key: 'defaultWeeklyQuota', label: 'Chỉ tiêu tuần mặc định (buổi)', max: 100 },
      { key: 'weeklyCap', label: 'Tối đa mỗi tuần (buổi)', min: 1, max: 100 },
      { key: 'minDurationMinutes', label: 'Thời lượng tối thiểu (phút)', min: 15, max: 1440 },
      { key: 'maxDurationMinutes', label: 'Thời lượng tối đa (phút)', min: 15, max: 1440 },
      { key: 'openBeforeMinutes', label: 'Mở lớp trước giờ học (phút)', max: 1440 },
      { key: 'absentAfterMinutes', label: 'Tính vắng sau giờ học (phút)', max: 1440 },
      { key: 'makeupDays', label: 'Hạn đặt buổi bù (ngày)', max: 365 },
    ],
  },
  {
    title: 'Tính Star và KPI',
    fields: [
      { key: 'refundBelowPercent', label: 'Hoàn Star khi dạy dưới (%)', max: 100 },
      { key: 'kpiMaxLateMinutes', label: 'Mở lớp trễ tối đa (phút)', max: 1440 },
      { key: 'kpiMinTaughtPercent', label: 'Thời lượng dạy tối thiểu (%)', max: 100 },
      { key: 'feedbackDays', label: 'Hạn đánh giá buổi học (ngày)', max: 365 },
    ],
  },
]

export const liveClassFields: LiveClassField[] = liveClassFieldGroups.flatMap((group) => group.fields)
