import { request } from '../lib/api'
import type { LessonLabelsResponse } from '../types/lessonLabels'

export type LessonContentType =
  'TEXT' | 'VIDEO' | 'ARTICLE' | 'QUIZ' | 'ASSIGNMENT' | 'SCORM' | 'LIVE' | 'PROGRAMMING'

export const LESSON_CONTENT_TYPES: { id: LessonContentType; label: string }[] = [
  { id: 'TEXT', label: 'Văn bản' },
  { id: 'VIDEO', label: 'Video' },
  { id: 'ARTICLE', label: 'Bài viết' },
  { id: 'QUIZ', label: 'Trắc nghiệm' },
  { id: 'ASSIGNMENT', label: 'Bài tập' },
  { id: 'SCORM', label: 'SCORM' },
  { id: 'LIVE', label: 'Lớp trực tiếp' },
  { id: 'PROGRAMMING', label: 'Lập trình' },
]

export interface LessonAdmin {
  id: string
  chapterId: string
  title: string
  description: string | null
  contentType: LessonContentType
  content: string | null
  videoUrl: string | null
  durationSeconds: number | null
  sequence: number
  published: boolean
  preview: boolean
  instructorContent: string | null
  instructorNotes: string | null
  updatedAt: string
  /** Included on the authoring detail GET; lists and mutations may omit it or return null. */
  labels?: LessonLabelsResponse | null
}

export interface SaveLessonRequest {
  title: string
  description: string | null
  contentType: LessonContentType
  content: string | null
  videoUrl: string | null
  durationSeconds: number | null
  instructorContent: string | null
  instructorNotes: string | null
  expectedUpdatedAt?: string
}

const path = (chapterId: string, lessonId?: string) =>
  `/api/v1/chapters/${encodeURIComponent(chapterId)}/lessons${lessonId ? `/${encodeURIComponent(lessonId)}` : ''}`

const data = <T>(response: { data?: T }): T => {
  if (response.data === undefined || response.data === null)
    throw new Error('Không nhận được dữ liệu bài học.')
  return response.data
}

export async function getAdminLessons(chapterId: string, signal?: AbortSignal): Promise<LessonAdmin[]> {
  return data(await request<LessonAdmin[]>(path(chapterId), { auth: true, signal }))
}

export async function getAdminLesson(chapterId: string, lessonId: string): Promise<LessonAdmin> {
  return data(await request<LessonAdmin>(path(chapterId, lessonId), { auth: true }))
}

export async function saveAdminLesson(
  chapterId: string,
  lesson: LessonAdmin | null,
  body: SaveLessonRequest
): Promise<LessonAdmin> {
  return data(
    await request<LessonAdmin>(path(chapterId, lesson?.id), {
      auth: true,
      method: lesson ? 'PUT' : 'POST',
      // Concurrency timestamps are opaque; never convert through Date/dayjs.
      body: { ...body, expectedUpdatedAt: lesson?.updatedAt },
    })
  )
}

export async function setAdminLessonState(
  lesson: LessonAdmin,
  state: { published: boolean; preview: boolean }
): Promise<LessonAdmin> {
  return data(
    await request<LessonAdmin>(`${path(lesson.chapterId, lesson.id)}/published`, {
      auth: true,
      method: 'PATCH',
      body: { ...state, expectedUpdatedAt: lesson.updatedAt },
    })
  )
}

export async function orderAdminLessons(chapterId: string, ids: string[]): Promise<LessonAdmin[]> {
  return data(
    await request<LessonAdmin[]>(`${path(chapterId)}/order`, {
      auth: true,
      method: 'PUT',
      body: { ids },
    })
  )
}

export async function deleteAdminLesson(chapterId: string, lessonId: string): Promise<void> {
  await request<void>(path(chapterId, lessonId), { auth: true, method: 'DELETE' })
}

export interface LessonVideoAdmin {
  id: string
  lessonId: string
  title: string
  videoUrl: string | null
  /** The library file behind the video, or null for an outside link. */
  fileId: string | null
  fileName: string | null
  durationSeconds: number | null
  sequence: number
  createdAt: string | null
}

export interface AddLessonVideoRequest {
  title?: string
  fileId?: string
  videoUrl?: string
  durationSeconds?: number | null
  sequence?: number
}

const videoPath = (lessonId: string, videoId?: string) =>
  `/api/v1/lessons/${encodeURIComponent(lessonId)}/videos${videoId ? `/${encodeURIComponent(videoId)}` : ''}`

export async function getLessonVideos(lessonId: string): Promise<LessonVideoAdmin[]> {
  return data(await request<LessonVideoAdmin[]>(videoPath(lessonId), { auth: true }))
}

/** Attaches a library video by fileId, or an outside http(s) link by videoUrl. */
export async function addLessonVideo(
  lessonId: string,
  body: AddLessonVideoRequest
): Promise<LessonVideoAdmin> {
  return data(
    await request<LessonVideoAdmin>(videoPath(lessonId), { auth: true, method: 'POST', body })
  )
}

export async function orderLessonVideos(
  lessonId: string,
  ids: string[]
): Promise<LessonVideoAdmin[]> {
  return data(
    await request<LessonVideoAdmin[]>(`${videoPath(lessonId)}/order`, {
      auth: true,
      method: 'PUT',
      body: { ids },
    })
  )
}

export async function deleteLessonVideo(lessonId: string, videoId: string): Promise<void> {
  await request<void>(videoPath(lessonId, videoId), { auth: true, method: 'DELETE' })
}
