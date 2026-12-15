import type { ChatStatus } from '../../types/chat'

/** What a request's state is called on the chat screens. */
export const chatStatusLabels: Record<ChatStatus, string> = {
  OPEN: 'Chờ hỗ trợ',
  IN_PROGRESS: 'Đang hỗ trợ',
  RESOLVED: 'Đã hoàn tất',
}

/** What happened to the Star a question cost, as the student reads it beside the amount. */
export const creditStatusLabels: Record<'HELD' | 'CAPTURED' | 'RELEASED', string> = {
  HELD: 'đang tạm giữ, chỉ trừ khi mentor trả lời',
  CAPTURED: 'đã trừ',
  RELEASED: 'đã hoàn lại',
}
