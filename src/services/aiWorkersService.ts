import { request } from '../lib/api'

/** The processes running AI jobs and the jobs of each lane of the queue. */
export type AiWorkersLoad = {
  workers: number
  heavySlots: number
  interactiveSlots: number
  heavyRunning: number
  interactiveRunning: number
  heavyPending: number
  interactivePending: number
}

export const aiWorkersService = {
  async load() {
    const response = await request<AiWorkersLoad>('/api/v1/admin/ai-settings/workers', { auth: true })
    if (!response.data) throw new Error('Không tải được trạng thái máy xử lý AI.')
    return response.data
  },
}
