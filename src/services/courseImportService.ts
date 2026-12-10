import { request, requestBlob } from '../lib/api'

/** One problem of the workbook; row and column are null when it is about the whole file or sheet. */
export interface CourseImportIssue {
  sheetName: string | null
  rowNumber: number | null
  columnName: string | null
  message: string
}

/** How many rows of each kind the file makes. */
export interface CourseImportCounts {
  roadmaps: number
  sectionCourses: number
  phases: number
  links: number
  chapters: number
  lessons: number
  teachers: number
}

/** A course of the file; its id is filled once the file has been imported. */
export interface CourseImportLine {
  id: string | null
  slug: string
  title: string
  type: string
}

/** What a check or an import gives; `saved` is true only once a file without errors has been imported. */
export interface CourseImportReport {
  saved: boolean
  errors: CourseImportIssue[]
  warnings: CourseImportIssue[]
  counts: CourseImportCounts | null
  courses: CourseImportLine[]
}

const BASE = '/api/v1/admin/courses/import'

export const COURSE_TEMPLATE_FILE_NAME = 'mau-nhap-khoa-hoc.xlsx'

export function downloadCourseTemplate(): Promise<Blob> {
  return requestBlob(`${BASE}/template`, { auth: true })
}

/** Checks the workbook, and with `save` keeps the courses it makes when no row failed. */
export async function importCourseWorkbook(
  file: File,
  save: boolean
): Promise<CourseImportReport> {
  const body = new FormData()
  body.append('file', file)
  const response = await request<CourseImportReport>(`${BASE}?save=${save}`, {
    method: 'POST',
    body,
    auth: true,
    timeoutMs: 120_000,
  })
  if (!response.data) throw new Error('Không nhận được kết quả nhập file.')
  return response.data
}
