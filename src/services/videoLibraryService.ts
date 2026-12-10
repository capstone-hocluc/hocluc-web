import { request } from '../lib/api'

export type VideoUsageFilter = 'ALL' | 'USED' | 'UNUSED'

export interface VideoLibraryItem {
  fileId: string
  fileName: string
  title: string | null
  durationSeconds: number | null
  fileSize: number
  uploadedByName: string | null
  createdAt: string
  /** How many lesson videos use this file; above zero the file cannot be deleted. */
  usageCount: number
}

export interface VideoLibraryPage {
  content: VideoLibraryItem[]
  pageNumber: number
  pageSize: number
  totalElements: number
  totalPages: number
  last: boolean
}

export interface VideoLibraryQuery {
  q?: string
  usage?: VideoUsageFilter
  page?: number
  size?: number
}

export interface VideoUsage {
  lessonVideoId: string
  lessonId: string
  lessonTitle: string
  chapterId: string | null
  chapterTitle: string | null
  courseId: string | null
  courseTitle: string | null
}

export interface VideoPreviewUrl {
  url: string
  expiresInSeconds: number
}

const BASE = '/api/v1/admin/videos'
const path = (fileId: string) => `${BASE}/${encodeURIComponent(fileId)}`

const data = <T>(response: { data?: T }): T => {
  if (response.data === undefined || response.data === null)
    throw new Error('Không nhận được dữ liệu thư viện video.')
  return response.data
}

export async function getVideoLibrary(query: VideoLibraryQuery = {}): Promise<VideoLibraryPage> {
  const params = new URLSearchParams()
  // An absent q reaches the backend as a null bind Postgres rejects (lower(bytea), HTTP 500), so an
  // empty search goes out as "%": the only pattern that matches every row, like no filter at all.
  params.set('q', query.q?.trim() || '%')
  params.set('usage', query.usage ?? 'ALL')
  params.set('page', String(query.page ?? 0))
  params.set('size', String(query.size ?? 20))
  return data(await request<VideoLibraryPage>(`${BASE}?${params}`, { auth: true }))
}

export async function getVideoUsage(fileId: string): Promise<VideoUsage[]> {
  return data(await request<VideoUsage[]>(`${path(fileId)}/usage`, { auth: true }))
}

/** A presigned link that lives 15 minutes; fetch it again when it expires. */
export async function getVideoPreviewUrl(fileId: string): Promise<VideoPreviewUrl> {
  return data(await request<VideoPreviewUrl>(`${path(fileId)}/preview-url`, { auth: true }))
}

export async function deleteLibraryVideo(fileId: string): Promise<void> {
  await request<void>(path(fileId), { auth: true, method: 'DELETE' })
}
