import type { StatusTone } from '../../../console/status'
import type { AiSavedQuizStatus } from '../../../../services/aiAssistantService'

/** Where the quiz made from the exam stands with students, in full (the header) and short (the exam list). */
export function savedQuizStatus(status: AiSavedQuizStatus | null | undefined) {
  if (status === 'PUBLISHED') return { label: 'Đang mở cho học sinh', short: 'Đang mở', tone: 'success' as StatusTone }
  if (status === 'DRAFT') return { label: 'Đã lưu, chưa mở', short: null, tone: 'neutral' as StatusTone }
  if (status === 'ARCHIVED') return { label: 'Đã đóng', short: null, tone: 'neutral' as StatusTone }
  return null
}
