import { request, requestBlob } from '../lib/api'
import type { TeacherQuestionType } from './teacherQuizService'
import type { ExtractedGroup, ExtractedQuestion, ExtractedSection, QuestionReviewStatus } from './aiExtractionService'
import type { BankIngestStage } from './bankReadingStream'

export const BANK_ANSWER_SOURCES = ['PUBLISHED_KEY', 'REFERENCE_KEY', 'AI_SOLVED', 'TEACHER', 'NONE'] as const
export type BankAnswerSource = (typeof BANK_ANSWER_SOURCES)[number]
export type BankLabelSource = 'JEV' | 'MANUAL'
export type BankIngestStatus = 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED'

export interface BankLabel {
  partCode: string | null
  domainCode: string | null
  domainNameVi: string | null
  patternCode: string | null
  patternNameVi: string | null
  primarySkillCode: string | null
  microSkillCode: string | null
  /** 0..1, null for a label a person set. */
  confidence: number | null
  needsFigure: number | null
  labelSource: BankLabelSource
}

export type BankQuestionStatus = 'DRAFT' | 'IN_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'RETIRED'
export type BankOrigin = 'INGEST' | 'QUIZ' | 'MANUAL' | 'AI'
export type BankDifficulty = 'DE' | 'TB' | 'KHO'
export interface BankScopes { administrator: boolean; authorSubjectIds: string[]; reviewerSubjectIds: string[] }
export interface BankQuestionWrite {
  question: { questionText: string; questionType: TeacherQuestionType; explanation: string | null; categoryId: string | null; options: Array<{ text: string; correct: boolean }> }
  difficulty: BankDifficulty | null
  changeNote: string | null
}
export interface BankVersion { versionNo: number; current: boolean; approved: boolean; text: string; passage: string | null; explanation: string | null; options: BankOption[]; createdByName: string | null; changeNote: string | null; createdAt: string }
export interface BankEvent { action: string; actorName: string | null; comment: string | null; versionNo: number | null; createdAt: string }

export interface BankQuestionRow {
  status: BankQuestionStatus
  origin: BankOrigin
  difficulty: BankDifficulty | null
  questionType: TeacherQuestionType
  id: string
  sourceCode: string | null
  sourceTitle: string | null
  year: number | null
  round: string | null
  sourceNumber: number | null
  text: string
  hasFigure: boolean
  hasFormula: boolean
  answerSource: BankAnswerSource
  reviewNeeded: boolean
  label: BankLabel | null
}

export interface BankOption {
  label: string
  text: string
  correct: boolean
}

export interface BankQuestionDetail {
  status: BankQuestionStatus
  origin: BankOrigin
  difficulty: BankDifficulty | null
  questionType: TeacherQuestionType
  categoryId: string | null
  categoryName: string | null
  headVersionNo: number
  approvedVersionNo: number | null
  createdByName: string | null
  canEdit: boolean
  canReview: boolean
  canRetire: boolean
  canRestore: boolean
  id: string
  sourceCode: string | null
  sourceTitle: string | null
  year: number | null
  round: string | null
  sourceNumber: number | null
  text: string
  passage: string | null
  explanation: string | null
  imageUrl: string | null
  passageImageUrl: string | null
  hasFigure: boolean
  hasFormula: boolean
  answerSource: BankAnswerSource
  reviewNeeded: boolean
  reviewNotes: string | null
  extractConfidence: number | null
  options: BankOption[]
  label: BankLabel | null
  /** The second model's check of the reading; null for a question stored before readings were checked. */
  reviewStatus: QuestionReviewStatus | null
}

export interface BankPatternChoice {
  code: string
  nameVi: string
  domainCode: string | null
  domainNameVi: string | null
  partCode: string | null
  /** The subject of the master data the pattern belongs to. */
  categoryId: string | null
  /** That subject and the subjects above it: a question of any of them may take the pattern. */
  subjectIds?: string[]
}

/** Whether a question of the subject may take the pattern: its own subject's patterns and those of the subjects under it. */
export function patternFitsSubject(pattern: BankPatternChoice, subjectId: string) {
  return pattern.subjectIds?.includes(subjectId) ?? pattern.categoryId === subjectId
}

export interface BankStats {
  total: number
  needsReview: number
  unlabelled: number
  byPart: Record<string, number>
  byYear: Record<string, number>
  byAnswerSource: Record<BankAnswerSource, number>
  /** Questions per subject; `id` null for those whose subject is not known. */
  bySubject: BankSubjectCount[]
}

export interface BankSubjectCount {
  id: string | null
  name: string | null
  count: number
}

/** The subject filter's value for questions whose subject is not known. */
export const NO_SUBJECT = 'none'

export interface BankQuestionPage {
  content: BankQuestionRow[]
  pageNumber: number
  pageSize: number
  totalElements: number
  totalPages: number
  last: boolean
}

export interface BankQuestionQuery {
  status?: BankQuestionStatus
  origin?: BankOrigin
  difficulty?: BankDifficulty
  mine?: boolean
  reviewable?: boolean
  /** In review, undisputed, labelled with enough confidence and well-formed: safe to approve in bulk. */
  readyToApprove?: boolean
  q?: string
  /** A subject's id, or {@link NO_SUBJECT}. */
  subject?: string
  partCode?: string
  domainCode?: string
  patternCode?: string
  primarySkillCode?: string
  year?: number
  answerSource?: BankAnswerSource
  needsReview?: boolean
  unlabelled?: boolean
  page?: number
  size?: number
}

const BASE = '/api/v1/question-bank'
const requireData = <T>(response: { data?: T }): T => {
  if (response.data === undefined) throw new Error('Không nhận được dữ liệu ngân hàng câu hỏi.')
  return response.data
}

export async function getBankQuestions(query: BankQuestionQuery = {}): Promise<BankQuestionPage> {
  const params = new URLSearchParams()
  Object.entries({ ...query, page: query.page ?? 0, size: query.size ?? 20 }).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value))
  })
  return requireData(await request<BankQuestionPage>(`${BASE}/questions?${params}`, { auth: true }))
}

export async function getBankQuestion(id: string): Promise<BankQuestionDetail> {
  return requireData(await request<BankQuestionDetail>(`${BASE}/questions/${encodeURIComponent(id)}`, { auth: true }))
}

/** Sets the question's pattern by hand; the part, domain and skills follow from it. STAFF and above. */
export async function relabelBankQuestion(id: string, patternCode: string): Promise<BankQuestionDetail> {
  return requireData(
    await request<BankQuestionDetail>(`${BASE}/questions/${encodeURIComponent(id)}/label`, {
      auth: true,
      method: 'PUT',
      body: { patternCode },
    })
  )
}

/** `probability`: 0..1, how likely the labelling model finds the pattern. `current`: the question has it now. */
export interface BankNearestPattern {
  code: string
  nameVi: string
  probability: number
  current: boolean
}

export interface BankNearestPatterns {
  /** Likeliest first. */
  patterns: BankNearestPattern[]
  /** How likely the question is of none of the label set. */
  none: number
}

/** The patterns one question is closest to, for a person to pick from; each call asks the labelling model. STAFF and above. */
export async function getNearestBankPatterns(id: string): Promise<BankNearestPatterns> {
  return requireData(
    await request<BankNearestPatterns>(`${BASE}/questions/${encodeURIComponent(id)}/nearest-patterns`, { auth: true })
  )
}

/** A person settles a reading the reviewer disputed; the paper's next labelling then includes it. STAFF and above. */
export async function approveBankReading(id: string): Promise<BankQuestionDetail> {
  return requireData(
    await request<BankQuestionDetail>(`${BASE}/questions/${encodeURIComponent(id)}/review/approve`, {
      auth: true,
      method: 'POST',
    })
  )
}

export async function getBankPatterns(): Promise<BankPatternChoice[]> {
  return requireData(await request<BankPatternChoice[]>(`${BASE}/patterns`, { auth: true }))
}

export async function getBankStats(options: { reviewable?: boolean } = {}): Promise<BankStats> {
  const query = options.reviewable ? '?reviewable=true' : ''
  return requireData(await request<BankStats>(`${BASE}/stats${query}`, { auth: true }))
}

export interface BankSource {
  id: string
  code: string
  title: string
  year: number | null
  round: string | null
  answerSource: BankAnswerSource
  status: BankIngestStatus
  progress: string | null
  error: string | null
  questionCount: number
  duplicateCount: number
  needsReviewCount: number
  unlabelledCount: number
  /** Questions with options and none marked correct: what the AI can still solve. Absent from an older server. */
  unansweredCount?: number
  /** Questions with an answer and no worked solution: the AI can write one. Absent from an older server. */
  unexplainedCount?: number
  /** When the paper was loaded; a paper still being read has no `finishedAt` yet. */
  createdAt: string
  /** When its reading last began (a paper read again starts over); absent from an older server. */
  startedAt?: string | null
  finishedAt: string | null
  /** Its files are kept: a failed paper can be read again without uploading them. */
  retryable: boolean
  hasExamFile?: boolean
}

export interface BankPaperUpload {
  /** The paper's code; given when loading again a paper already in the list, so its row is reused. */
  code?: string
  exam: File
  key?: File | null
  title?: string
  year?: number
  round?: string
  /** Required with a key: whether the key is the official one or a reference copy. */
  answerSource?: BankAnswerSource
}

export async function getBankSources(): Promise<BankSource[]> {
  return requireData(await request<BankSource[]>(`${BASE}/sources`, { auth: true }))
}

/** A question's band on the page it starts on, top and bottom as fractions of the page height. */
export interface BankPaperRegion {
  number: number
  page: number
  top: number
  bottom: number
}

/** What the AI has read of a paper: the parts read so far while it works, all of it (key applied) once finished. */
export interface BankReading {
  sourceId: string
  status: BankIngestStatus
  /** The step it is on, or failed at; null for a paper loaded before steps were kept. */
  stage: BankIngestStage | null
  progress: string | null
  error: string | null
  finished: boolean
  /** 0 when the paper's PDF was not kept (loaded before pages were stored). */
  pageCount: number
  sections: ExtractedSection[]
  groups: ExtractedGroup[]
  questions: ExtractedQuestion[]
  /** Empty for a scan: its questions are shown by page only. */
  regions: BankPaperRegion[]
}

export async function getBankReading(sourceId: string): Promise<BankReading> {
  return requireData(await request<BankReading>(`${BASE}/sources/${encodeURIComponent(sourceId)}/reading`, { auth: true }))
}

/** One page of the paper as a PNG; the caller owns the blob. */
export function getBankPaperPage(sourceId: string, page: number): Promise<Blob> {
  return requestBlob(`${BASE}/sources/${encodeURIComponent(sourceId)}/pages/${page}`, { auth: true })
}

/** Whether Jev can label now (a key and active Master Data); `reason` says why not. */
export interface BankLabelling {
  ready: boolean
  reason: string | null
  /** Jev is labelling the questions written or imported by hand. */
  running: boolean
}

/** What one ask to label everything queued: questions written by hand, and papers labelled again. */
export interface BankLabelRun {
  questions: number
  papers: number
}

export async function getBankLabelling(): Promise<BankLabelling> {
  return requireData(await request<BankLabelling>(`${BASE}/labelling`, { auth: true }))
}

/** Has Jev label a finished paper's unlabelled questions (its own tokens only, the paper is not read again). */
/** Has Jev label every question without a label, of one subject or of all. STAFF and above; costs tokens. */
export async function labelUnlabelledBankQuestions(subject?: string): Promise<BankLabelRun> {
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : ''
  return requireData(
    await request<BankLabelRun>(`${BASE}/questions/label${query}`, { auth: true, method: 'POST' })
  )
}

export async function labelBankSource(sourceId: string): Promise<BankSource> {
  return requireData(
    await request<BankSource>(`${BASE}/sources/${encodeURIComponent(sourceId)}/label`, { auth: true, method: 'POST' })
  )
}

/** Has the AI answer the paper's questions without an answer and write the solutions missing, for a teacher to confirm. */
export async function solveBankSource(sourceId: string): Promise<BankSource> {
  return requireData(
    await request<BankSource>(`${BASE}/sources/${encodeURIComponent(sourceId)}/solve`, { auth: true, method: 'POST' })
  )
}

/** The teacher picks the one correct option of a question not approved yet. */
export async function pickBankAnswer(id: string, label: string): Promise<BankQuestionDetail> {
  return requireData(
    await request<BankQuestionDetail>(`${BASE}/questions/${encodeURIComponent(id)}/answer`, {
      auth: true,
      method: 'PUT',
      body: { label },
    })
  )
}

/** Reads a failed paper again from its kept files; it costs tokens for what was not read yet. STAFF and above. */
export async function retryBankSource(sourceId: string): Promise<BankSource> {
  return requireData(
    await request<BankSource>(`${BASE}/sources/${encodeURIComponent(sourceId)}/retry`, { auth: true, method: 'POST' })
  )
}

export type BankKeySource = Extract<BankAnswerSource, 'PUBLISHED_KEY' | 'REFERENCE_KEY'>

export interface BankKeyResult {
  matchedCount: number
  changedNumbers: number[]
  skippedNumbers: number[]
  unmatchedNumbers: number[]
}

function keyForm(key: File | null, answerSource: BankKeySource) {
  const body = new FormData()
  if (key) {
    body.set('key', key)
    body.set('answerSource', answerSource)
  }
  return body
}

export async function uploadBankAnswerKey(id: string, key: File, answerSource: BankKeySource): Promise<BankKeyResult> {
  return requireData(await request<BankKeyResult>(BASE + '/sources/' + encodeURIComponent(id) + '/answer-key', {
    auth: true, method: 'POST', body: keyForm(key, answerSource), timeoutMs: 120_000,
  }))
}

export async function rereadBankPaper(id: string, key: File | null, answerSource: BankKeySource): Promise<BankSource> {
  return requireData(await request<BankSource>(BASE + '/sources/' + encodeURIComponent(id) + '/reread', {
    auth: true, method: 'POST', body: keyForm(key, answerSource), timeoutMs: 120_000,
  }))
}

/** Queues one paper for the AI to read; it costs tokens. STAFF and above. Follow it through getBankSources. */
export async function importBankPaper(upload: BankPaperUpload): Promise<BankSource> {
  const body = new FormData()
  body.set('exam', upload.exam)
  if (upload.key) body.set('key', upload.key)
  if (upload.code) body.set('code', upload.code)
  if (upload.title) body.set('title', upload.title)
  if (upload.year !== undefined) body.set('year', String(upload.year))
  if (upload.round) body.set('round', upload.round)
  if (upload.key && upload.answerSource) body.set('answerSource', upload.answerSource)
  return requireData(await request<BankSource>(`${BASE}/sources`, { auth: true, method: 'POST', body, timeoutMs: 120_000 }))
}

export interface BankSourceDetails {
  title: string
  year: number | null
  round: string | null
}

/** Corrects the details printed on a paper; its files and questions stay as they are. STAFF and above. */
export async function updateBankSource(sourceId: string, details: BankSourceDetails): Promise<BankSource> {
  return requireData(
    await request<BankSource>(`${BASE}/sources/${encodeURIComponent(sourceId)}`, {
      auth: true,
      method: 'PATCH',
      body: details,
    })
  )
}

/** Removes a paper with its questions and labels; refused while it is waiting or being read. STAFF and above. */
export async function deleteBankSource(sourceId: string): Promise<void> {
  await request<void>(`${BASE}/sources/${encodeURIComponent(sourceId)}`, { auth: true, method: 'DELETE' })
}

export interface BankBulkApproveResult {
  approved: string[]
  skipped: Array<{ id: string; reason: string }>
}

export async function getBankScopes(): Promise<BankScopes> {
  return requireData(await request<BankScopes>(`${BASE}/me/scopes`, { auth: true }))
}

export async function createBankQuestion(body: BankQuestionWrite): Promise<BankQuestionDetail> {
  return requireData(await request<BankQuestionDetail>(`${BASE}/questions`, {
    auth: true,
    method: 'POST',
    body,
  }))
}

export async function updateBankQuestion(
  id: string,
  body: BankQuestionWrite & { expectedVersionNo: number }
): Promise<BankQuestionDetail> {
  return requireData(await request<BankQuestionDetail>(`${BASE}/questions/${encodeURIComponent(id)}`, {
    auth: true,
    method: 'PUT',
    body,
  }))
}

export async function getBankVersions(id: string): Promise<BankVersion[]> {
  return requireData(await request<BankVersion[]>(`${BASE}/questions/${encodeURIComponent(id)}/versions`, { auth: true }))
}

export async function getBankEvents(id: string): Promise<BankEvent[]> {
  return requireData(await request<BankEvent[]>(`${BASE}/questions/${encodeURIComponent(id)}/events`, { auth: true }))
}

export async function changeBankQuestionStatus(
  id: string,
  action: 'submit' | 'approve' | 'request-changes' | 'retire' | 'restore',
  comment: string | null = null
): Promise<BankQuestionDetail> {
  return requireData(await request<BankQuestionDetail>(`${BASE}/questions/${encodeURIComponent(id)}/${action}`, {
    auth: true,
    method: 'POST',
    body: { comment },
  }))
}

export async function bulkApproveBankQuestions(
  questionIds: string[],
  comment: string | null = null
): Promise<BankBulkApproveResult> {
  return requireData(await request<BankBulkApproveResult>(`${BASE}/questions/bulk-approve`, {
    auth: true,
    method: 'POST',
    body: { questionIds, comment },
  }))
}
