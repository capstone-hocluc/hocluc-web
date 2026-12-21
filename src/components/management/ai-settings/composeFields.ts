import type { ComposeValues } from '../../../services/composeSettingsService'

export interface ComposeField {
  key: keyof ComposeValues
  label: string
  /** The allowed range as shown to the admin; the server checks it again. */
  range: string
  min?: number
  max?: number
  step?: number
}

export const composeFields: ComposeField[] = [
  {
    key: 'reuseRatio',
    label: 'Tỷ lệ dùng lại câu hỏi',
    range: '0 – 1',
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    key: 'maxCellsPerCall',
    label: 'Số ô mỗi lần gọi',
    range: '1 – 200',
    min: 1,
    max: 200,
    step: 1,
  },
  {
    key: 'minHardShare',
    label: 'Tỷ lệ câu khó tối thiểu',
    range: '0 – 0,5',
    min: 0,
    max: 0.5,
    step: 0.01,
  },
  { key: 'maxRepairAttempts', label: 'Số lần sửa tối đa', range: '0 – 2', min: 0, max: 2, step: 1 },
  {
    key: 'maxAnswerRewrites',
    label: 'Số lần viết lại tối đa',
    range: '0 – 2',
    min: 0,
    max: 2,
    step: 1,
  },
  {
    key: 'consecutiveFailureLimit',
    label: 'Số lỗi liên tiếp tối đa',
    range: '1 – 100',
    min: 1,
    max: 100,
    step: 1,
  },
  {
    key: 'similarityThreshold',
    label: 'Ngưỡng trùng lặp',
    range: '0 – 1',
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    key: 'parallelism',
    label: 'Số phần chạy song song',
    range: '1 – 20',
    min: 1,
    max: 20,
    step: 1,
  },
  {
    key: 'perTeacher',
    label: 'Số đề mỗi người soạn cùng lúc',
    range: '1 – 20 · bộ câu ngắn và sửa câu không tính',
    min: 1,
    max: 20,
    step: 1,
  },
  {
    key: 'maxTokensPerJob',
    label: 'Token tối đa mỗi đề',
    range: '0 – 100.000.000 · 0 là không giới hạn',
    min: 0,
    max: 100000000,
    step: 1,
  },
  { key: 'mathSandboxUrl', label: 'Địa chỉ math sandbox', range: 'Địa chỉ http(s)' },
]
