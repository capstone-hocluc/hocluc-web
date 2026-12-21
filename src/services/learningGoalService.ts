import { request, requestBlob } from '../lib/api'

export type GoalKind = 'universities' | 'majors'
export interface GoalEntry {
  id: string
  code: string
  name: string
  active: boolean
  universityId?: string
  universityName?: string
  /** Majors only: the reference admission score on the 0-1200 scale. */
  referenceScore?: number | null
}
export interface GoalPage {
  content: GoalEntry[]
  pageNumber: number
  totalElements: number
  totalPages: number
  last: boolean
}
export interface GoalImportError { sheet: string; row: number; column: string; message: string }
export interface GoalImportResult {
  universitiesCreated: number
  majorsCreated: number
  skipped: number
  errors: GoalImportError[]
}
export type GoalBody = Pick<GoalEntry, 'code' | 'name' | 'active' | 'universityId'> & {
  referenceScore?: number | null
}
const ADMIN = '/api/v1/admin/learning-goals'

async function data<T>(path: string, options: Parameters<typeof request>[1] = {}): Promise<T> {
  const response = await request<T>(path, { ...options, auth: true, guardIdentity: true })
  if (!response.success || response.data == null) throw new Error(response.message || 'Chưa nhận được dữ liệu trường và ngành.')
  return response.data
}

export function getGoalChoices(kind: GoalKind, universityId?: string) {
  const query = universityId ? `?universityId=${encodeURIComponent(universityId)}` : ''
  return data<GoalEntry[]>(`/api/v1/learning-goals/${kind}${query}`)
}
export function getAdminGoals(kind: GoalKind, query: { search?: string; page?: number; size?: number; universityId?: string; active?: string }) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) if (value != null && value !== '') params.set(key, String(value))
  return data<GoalPage>(`${ADMIN}/${kind}?${params}`)
}
export function saveGoal(kind: GoalKind, id: string | null, body: GoalBody) {
  return data<GoalEntry>(`${ADMIN}/${kind}${id ? `/${encodeURIComponent(id)}` : ''}`, { method: id ? 'PUT' : 'POST', body })
}
export async function removeGoal(kind: GoalKind, id: string) {
  await request(`${ADMIN}/${kind}/${encodeURIComponent(id)}`, { auth: true, guardIdentity: true, method: 'DELETE' })
}
export const getGoalTemplate = () => requestBlob(`${ADMIN}/template.xlsx`, { auth: true })
export async function downloadGoalTemplate() {
  const blob = await getGoalTemplate()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url; link.download = 'mau-truong-nganh-dgnl.xlsx'; link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function importGoals(file: File) {
  const body = new FormData()
  body.append('file', file)
  return data<GoalImportResult>(`${ADMIN}/import`, { method: 'POST', body, timeoutMs: 60_000 })
}
