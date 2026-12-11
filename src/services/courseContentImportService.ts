import { request, requestBlob } from '../lib/api'

export type ImportedLessonType = 'TEXT' | 'VIDEO'

/** A skill the AI suggested for an outcome or a lesson; only kept in the form, never sent back. */
export interface SuggestedSkill {
  code: string
  name: string | null
  confidence: number
}

export interface ImportedOutcome {
  /** Left empty: CLO1, CLO2… by its place. */
  code: string | null
  description: string
  skillCodes: string[]
  suggestedSkills?: SuggestedSkill[]
}

export interface ImportedLesson {
  title: string
  type: ImportedLessonType
  content: string | null
  /** A video file name (matched with an uploaded file), a link, or, once uploaded, its storage key. */
  video: string | null
  preview: boolean
  /** The skills the lesson teaches, picked from the suggestions; the first is its main one. */
  skillCodes?: string[]
  suggestedSkills?: SuggestedSkill[]
}

export interface ImportedChapter {
  title: string
  description: string | null
  lessons: ImportedLesson[]
}

/** One problem of the workbook; row and column are null when it is about the whole file or sheet. */
export interface ImportIssue {
  sheetName: string | null
  rowNumber: number | null
  columnName: string | null
  message: string
}

/** One course's content read from a workbook; nothing is saved until it is sent back. */
export interface CourseContentDraft {
  outcomes: ImportedOutcome[]
  chapters: ImportedChapter[]
  errors: ImportIssue[]
}

export interface SavedContent {
  outcomes: number
  chapters: number
  lessons: number
  publishedLessons: number
}

const BASE = '/api/v1/admin/courses'

export const CONTENT_TEMPLATE_FILE_NAME = 'mau-noi-dung-khoa-hoc.xlsx'

export function downloadContentTemplate(): Promise<Blob> {
  return requestBlob(`${BASE}/content-import/template`, { auth: true })
}

/** Reads the workbook into a draft to check and edit. */
export async function previewCourseContent(file: File): Promise<CourseContentDraft> {
  const body = new FormData()
  body.append('file', file)
  const response = await request<CourseContentDraft>(`${BASE}/content-import/preview`, {
    method: 'POST',
    body,
    auth: true,
    timeoutMs: 120_000,
  })
  if (!response.data) throw new Error('Không đọc được file Excel.')
  return response.data
}

/** Adds the checked draft to the course, all or nothing. */
export async function saveCourseContent(
  courseId: string,
  draft: CourseContentDraft
): Promise<SavedContent> {
  const response = await request<SavedContent>(
    `${BASE}/${encodeURIComponent(courseId)}/content-import`,
    {
      method: 'POST',
      body: {
        outcomes: draft.outcomes.map(({ suggestedSkills: _shown, ...outcome }) => outcome),
        chapters: draft.chapters.map((chapter) => ({
          ...chapter,
          lessons: chapter.lessons.map(({ suggestedSkills: _shown, ...lesson }) => lesson),
        })),
      },
      auth: true,
      timeoutMs: 120_000,
    }
  )
  if (!response.data) throw new Error('Không lưu được nội dung khóa học.')
  return response.data
}

/** A link to a video somewhere else, as opposed to a file name from the workbook. */
export const isVideoLink = (value: string) => /^https?:\/\//i.test(value.trim())

/** What the AI reads about the course around each outcome and lesson. `categoryId` null: several subjects. */
export interface DraftCourseContext {
  categoryId: string | null
  title: string
  shortIntroduction: string
  description: string
}

export interface DraftSkillSuggestions {
  /** One list per outcome, in the draft's order. */
  outcomes: SuggestedSkill[][]
  /** Per chapter, one list per lesson. */
  lessons: SuggestedSkill[][][]
  /** Items the AI could not answer for. */
  failed: number
}

/** Skills for the draft's outcomes and lessons, read with the course around them; nothing is saved. */
export async function suggestDraftSkills(
  context: DraftCourseContext,
  draft: CourseContentDraft
): Promise<DraftSkillSuggestions> {
  const response = await request<DraftSkillSuggestions>('/api/v1/authoring/course-drafts/skill-suggestions', {
    method: 'POST',
    auth: true,
    timeoutMs: 240_000,
    body: {
      categoryId: context.categoryId,
      title: context.title.trim() || null,
      shortIntroduction: context.shortIntroduction.trim() || null,
      description: context.description.trim() || null,
      outcomes: draft.outcomes.map((outcome) => ({ description: outcome.description })),
      chapters: draft.chapters.map((chapter) => ({
        title: chapter.title,
        description: chapter.description,
        lessons: chapter.lessons.map((lesson) => ({
          title: lesson.title,
          content: lesson.type === 'TEXT' ? lesson.content : null,
        })),
      })),
    },
  })
  if (!response.data) throw new Error('Không gợi ý được nhãn.')
  return response.data
}
