import type { ConfidenceValues } from '../../../services/confidenceSettingsService'
export const confidenceFields: { key: keyof ConfidenceValues; label: string }[] = [
  { key: 'reviewBelow', label: 'Ngưỡng đưa câu hỏi đi duyệt' },
  { key: 'minLabelConfidence', label: 'Ngưỡng thêm nhãn tối thiểu' },
  { key: 'chatSubjectMinConfidence', label: 'Ngưỡng nhận diện môn học' },
]
