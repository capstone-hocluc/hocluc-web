import { request } from '../lib/api'

export interface TeacherDocumentType {
  id: string
  name: string
  description: string | null
  required: boolean
  active: boolean
  displayOrder: number
}

export interface TeacherDocumentTypeInput {
  name: string
  description: string | null
  required: boolean
  active: boolean
  displayOrder: number
}

export interface TeacherDocument {
  id: string
  typeId: string
  typeName: string
  title: string
  issuer: string | null
  issuedYear: number | null
  fileName: string
  mimeType: string
  fileSize: number
  uploadedAt: string
}

export interface TeacherDocumentsOverview {
  teacherId: string
  types: TeacherDocumentType[]
  documents: TeacherDocument[]
  complete: boolean
  missingTypes: TeacherDocumentType[]
}

export interface TeacherDocumentFile {
  url: string
  fileName: string
  mimeType: string
}

export interface TeacherDocumentStatus {
  teacherId: string
  name: string
  email: string
  avatarUrl: string | null
  complete: boolean
  documentCount: number
  missingTypes: string[]
}

export interface PublicTeacherDocument {
  id: string
  typeName: string
  title: string
  issuer: string | null
  issuedYear: number | null
  mimeType: string
}

export interface PublicTeacherCourse {
  id: string
  title: string
  imageUrl: string | null
  subject: string | null
  courseType: string | null
}

export interface PublicTeacherProfile {
  id: string
  name: string
  avatarUrl: string | null
  portraitUrl: string | null
  title: string | null
  bio: string | null
  highlights: string[]
  subjects: string[]
  courses: PublicTeacherCourse[]
  documents: PublicTeacherDocument[]
}

export interface UploadTeacherDocumentInput {
  file: File
  typeId: string
  title: string
  issuer?: string
  issuedYear?: number | null
}

export async function getMyTeacherDocuments(): Promise<TeacherDocumentsOverview> {
  const response = await request<TeacherDocumentsOverview>('/api/v1/teacher/documents', {
    auth: true,
    guardIdentity: true,
  })
  if (!response.data) throw new Error('Không tải được danh sách giấy tờ.')
  return response.data
}

export async function uploadMyTeacherDocument(
  input: UploadTeacherDocumentInput
): Promise<TeacherDocument> {
  const form = new FormData()
  form.append('file', input.file)
  form.append('typeId', input.typeId)
  form.append('title', input.title.trim())
  const issuer = input.issuer?.trim()
  if (issuer) form.append('issuer', issuer)
  if (input.issuedYear !== undefined && input.issuedYear !== null) {
    form.append('issuedYear', String(input.issuedYear))
  }

  const response = await request<TeacherDocument>('/api/v1/teacher/documents', {
    method: 'POST',
    auth: true,
    guardIdentity: true,
    body: form,
  })
  if (!response.data) throw new Error('Không tải lên được giấy tờ.')
  return response.data
}

export async function deleteMyTeacherDocument(documentId: string): Promise<void> {
  await request<void>(`/api/v1/teacher/documents/${encodeURIComponent(documentId)}`, {
    method: 'DELETE',
    auth: true,
    guardIdentity: true,
  })
}

export async function getAdminTeacherDocumentTypes(): Promise<TeacherDocumentType[]> {
  const response = await request<TeacherDocumentType[]>('/api/v1/admin/teacher-document-types', {
    auth: true,
    guardIdentity: true,
  })
  return response.data ?? []
}

export async function createAdminTeacherDocumentType(
  body: TeacherDocumentTypeInput
): Promise<TeacherDocumentType> {
  const response = await request<TeacherDocumentType>('/api/v1/admin/teacher-document-types', {
    method: 'POST',
    auth: true,
    guardIdentity: true,
    body,
  })
  if (!response.data) throw new Error('Không tạo được loại giấy tờ.')
  return response.data
}

export async function updateAdminTeacherDocumentType(
  id: string,
  body: TeacherDocumentTypeInput
): Promise<TeacherDocumentType> {
  const response = await request<TeacherDocumentType>(
    `/api/v1/admin/teacher-document-types/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      auth: true,
      guardIdentity: true,
      body,
    }
  )
  if (!response.data) throw new Error('Không cập nhật được loại giấy tờ.')
  return response.data
}

export async function deleteAdminTeacherDocumentType(id: string): Promise<void> {
  await request<void>(`/api/v1/admin/teacher-document-types/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true,
    guardIdentity: true,
  })
}

export async function getAdminTeacherDocumentStatuses(): Promise<TeacherDocumentStatus[]> {
  const response = await request<TeacherDocumentStatus[]>(
    '/api/v1/admin/teacher-documents/teachers',
    {
      auth: true,
      guardIdentity: true,
    }
  )
  return response.data ?? []
}

export async function getAdminTeacherDocumentsOverview(
  teacherId: string
): Promise<TeacherDocumentsOverview> {
  const response = await request<TeacherDocumentsOverview>(
    `/api/v1/admin/teacher-documents/teachers/${encodeURIComponent(teacherId)}`,
    {
      auth: true,
      guardIdentity: true,
    }
  )
  if (!response.data) throw new Error('Không tải được giấy tờ của giáo viên.')
  return response.data
}

/** Signed URLs expire in ~10 minutes: always call on demand and never cache. */
export async function getTeacherDocumentFile(
  teacherId: string,
  documentId: string
): Promise<TeacherDocumentFile> {
  const response = await request<TeacherDocumentFile>(
    `/api/v1/teachers/${encodeURIComponent(teacherId)}/documents/${encodeURIComponent(documentId)}/file`,
    { auth: true }
  )
  if (!response.data) throw new Error('Không mở được tệp giấy tờ.')
  return response.data
}
