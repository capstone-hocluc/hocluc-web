import type {
  TeacherDocumentStatus,
  TeacherDocumentType,
  TeacherDocumentsOverview,
} from '../services/teacherDocumentService'

export const TEACHER_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024
export const TEACHER_DOCUMENT_MAX_COUNT = 30
export const TEACHER_DOCUMENT_MIN_YEAR = 1950
export const TEACHER_DOCUMENT_ACCEPT =
  '.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp'

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
])
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp']

export function isImageMimeType(mimeType?: string | null): boolean {
  return Boolean(mimeType && mimeType.toLowerCase().startsWith('image/'))
}

export function isPdfMimeType(mimeType?: string | null): boolean {
  return Boolean(mimeType && mimeType.toLowerCase() === 'application/pdf')
}

export function isAllowedDocumentFile(file: File): boolean {
  const mime = file.type.toLowerCase()
  if (mime && ALLOWED_MIME_TYPES.has(mime)) return true
  const name = file.name.toLowerCase()
  return ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext))
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function validateTeacherDocumentUpload(input: {
  typeId: string
  title: string
  issuer: string
  issuedYear: string
  file: File | null
  currentCount: number
}): string | null {
  if (input.currentCount >= TEACHER_DOCUMENT_MAX_COUNT) {
    return `Bạn đã đạt giới hạn tối đa ${TEACHER_DOCUMENT_MAX_COUNT} giấy tờ.`
  }
  if (!input.typeId) {
    return 'Vui lòng chọn loại giấy tờ.'
  }
  const title = input.title.trim()
  if (!title) {
    return 'Vui lòng nhập tên giấy tờ.'
  }
  if (title.length > 200) {
    return 'Tên giấy tờ tối đa 200 ký tự.'
  }
  const issuer = input.issuer.trim()
  if (issuer.length > 200) {
    return 'Nơi cấp tối đa 200 ký tự.'
  }
  const yearText = input.issuedYear.trim()
  if (yearText) {
    const year = Number(yearText)
    const maxYear = new Date().getFullYear()
    if (!Number.isInteger(year) || year < TEACHER_DOCUMENT_MIN_YEAR || year > maxYear) {
      return `Năm cấp phải nằm trong khoảng ${TEACHER_DOCUMENT_MIN_YEAR}–${maxYear}.`
    }
  }
  if (!input.file) {
    return 'Vui lòng chọn tệp giấy tờ.'
  }
  if (!isAllowedDocumentFile(input.file)) {
    return 'Chỉ hỗ trợ tệp PDF, PNG, JPG, JPEG hoặc WEBP.'
  }
  if (input.file.size > TEACHER_DOCUMENT_MAX_BYTES) {
    return 'Dung lượng tệp tối đa là 10 MB.'
  }
  return null
}

export interface RequiredDocumentChecklistItem {
  type: TeacherDocumentType
  submitted: boolean
  count: number
}

export function buildRequiredChecklist(
  overview: TeacherDocumentsOverview
): RequiredDocumentChecklistItem[] {
  const missingIds = new Set(overview.missingTypes.map((item) => item.id))
  const countByType = new Map<string, number>()
  for (const doc of overview.documents) {
    countByType.set(doc.typeId, (countByType.get(doc.typeId) ?? 0) + 1)
  }

  return [...overview.types]
    .filter((type) => type.active && type.required)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((type) => {
      const count = countByType.get(type.id) ?? 0
      return {
        type,
        submitted: !missingIds.has(type.id) && count > 0,
        count,
      }
    })
}

export function teacherDocumentStatusChip(
  status: Pick<TeacherDocumentStatus, 'complete' | 'missingTypes'>
): { label: string; tone: 'success' | 'warning' } {
  if (status.complete) return { label: 'Đủ', tone: 'success' }
  const missingCount = status.missingTypes.length
  return {
    label: missingCount > 0 ? `Thiếu ${missingCount}` : 'Chưa đủ',
    tone: 'warning',
  }
}
