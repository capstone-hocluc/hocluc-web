import type { ChatStatus } from '../../../types/chat'

export const QUEUE_STATUS_LABELS: Record<ChatStatus, string> = {
  OPEN: 'Chờ hỗ trợ',
  IN_PROGRESS: 'Đang hỗ trợ',
  RESOLVED: 'Đã hoàn thành',
}

export type QueueTab = 'all' | ChatStatus
