import type { LiveClassRules } from '../../../services/liveBookingService'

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

/** The ranges the backend's own settings validation accepts. */
export const liveClassFieldGroups: LiveClassFieldGroup[] = [
  {
    title: 'Đặt chỗ',
    fields: [
      { key: 'bookingLeadDays', label: 'Đặt trước (ngày)', max: 3650 },
      { key: 'bookingCloseMinutes', label: 'Đóng đặt chỗ trước giờ học (phút)', max: 100000 },
      { key: 'studentCancelHours', label: 'Học viên được hủy trước (giờ)', max: 100000 },
      { key: 'maxSeats', label: 'Số chỗ mỗi buổi', max: 3650, hint: '0 = không giới hạn' },
      { key: 'minBookings', label: 'Số chỗ tối thiểu để giữ Star', max: 3650 },
    ],
  },
  {
    title: 'Giá',
    fields: [
      { key: 'bookPrice', label: 'Đặt trước (Star)', max: 1000000 },
      { key: 'walkInPrice', label: 'Vào thẳng (Star)', max: 1000000 },
      { key: 'outsiderMultiplier', label: 'Hệ số giá cho học sinh chưa mua khóa', min: 1, max: 10, hint: 'Chỉ lớp tuần không thuộc khóa nào; 2 = gấp đôi' },
    ],
  },
  {
    title: 'Lịch dạy',
    fields: [
      { key: 'defaultWeeklyQuota', label: 'Chỉ tiêu tuần mặc định (buổi)', max: 3650 },
      { key: 'weeklyCap', label: 'Tối đa mỗi tuần (buổi)', min: 1, max: 3650 },
      { key: 'minDurationMinutes', label: 'Thời lượng tối thiểu (phút)', max: 100000 },
      { key: 'maxDurationMinutes', label: 'Thời lượng tối đa (phút)', max: 100000 },
      { key: 'openBeforeMinutes', label: 'Mở lớp trước giờ học (phút)', max: 100000 },
      { key: 'absentAfterMinutes', label: 'Tính vắng sau giờ học (phút)', max: 100000 },
      { key: 'makeupDays', label: 'Hạn đặt buổi bù (ngày)', max: 3650 },
    ],
  },
  {
    title: 'Tính Star và KPI',
    fields: [
      { key: 'refundBelowPercent', label: 'Hoàn Star khi dạy dưới (%)', max: 100 },
      { key: 'kpiMaxLateMinutes', label: 'Mở lớp trễ tối đa (phút)', max: 100000 },
      { key: 'kpiMinTaughtPercent', label: 'Thời lượng dạy tối thiểu (%)', max: 100 },
      { key: 'feedbackDays', label: 'Hạn đánh giá buổi học (ngày)', max: 3650 },
    ],
  },
]

export const liveClassFields: LiveClassField[] = liveClassFieldGroups.flatMap((group) => group.fields)
