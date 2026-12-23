import { EventStreamContentType, fetchEventSource } from '@microsoft/fetch-event-source'
import { API_BASE_URL, getAccessToken, refreshAfterUnauthorized, request } from '../lib/api'
import type { BankSource } from './questionBankService'
import { assertQuizWriteAccess } from './teacherQuizService'

/** 'revise' is a compose run that rewrites named questions ("Sửa câu 2"); the composer never offers it as a mode. */
export type AiAssistantMode = 'ask' | 'compose' | 'mock-exam' | 'revise'
export type AiDifficulty = 'DE' | 'TB' | 'KHO'
export type AiExamFormat = 'VACT_2025' | 'VACT_2018'
export type AiDraftSource = 'AI' | 'BANK' | 'MANUAL'

export interface AiConversation {
  id: string
  quizId?: string | null
  ownerId?: string
  title: string
  subjectId: string | null
  mode?: AiAssistantMode | string | null
  createdAt: string
  updatedAt: string
  /** When the exam last went out through "Xuất bản"; null while it is a draft. */
  publishedAt?: string | null
  publishedAs?: AiPublishedAs | null
  /** The status of the quiz last made from the exam, as it is now; null when there is none. */
  savedQuizStatus?: AiSavedQuizStatus | null
}

/** A quiz made from the exam: a draft, open to students, or closed. */
export type AiSavedQuizStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'

/** How an exam went out: a course quiz, a mock exam, or a Word or PDF file. */
export type AiPublishedAs = 'QUIZ' | 'EXAM' | 'DOCX' | 'PDF'

export interface AiConversationPage {
  content: AiConversation[]
  pageNumber?: number
  pageSize?: number
  totalElements?: number
  totalPages?: number
  last?: boolean
}

export interface AiAgentStep {
  type: 'THINKING' | 'TOOL_CALL' | 'TOOL_RESULT' | 'FINAL' | string
  iteration?: number | null
  text?: string | null
  toolName?: string | null
  arguments?: unknown
  resultSize?: number | null
}

/** An image or PDF the teacher attached to an ask question, as the server stored it. */
export interface AiAttachment {
  key: string
  name: string
  contentType: string
  size: number
}

/** One step of a finished run, kept with its reply: a stage, tool or slot event of its stream and when it was written. */
export interface AiRunStep {
  type: string
  /** Epoch milliseconds. */
  at: number
  data: unknown
}

export interface AiMessage {
  id: string
  /** The message this one follows; none on messages older than versions, which follow the one before them. */
  parentId?: string | null
  conversationId?: string
  role: 'USER' | 'ASSISTANT'
  mode?: AiAssistantMode | string | null
  content: string
  trace?: AiAgentStep[] | string[] | null
  /** The steps of the run behind this reply, as its stream showed them; none on replies older than these. */
  steps?: AiRunStep[] | null
  /** What the teacher might ask next, once proposed for an ask answer. */
  suggestions?: string[] | null
  /** The reply asks the teacher a question: its `suggestions` are the answers to pick from. */
  asksTeacher?: boolean | null
  /** The teacher may pick several of those answers at once. */
  asksMultiple?: boolean | null
  /** The first of those answers is the one the assistant recommends. */
  asksRecommended?: boolean | null
  /** Why it recommends that answer, in one short sentence. */
  recommendReason?: string | null
  /** The draft questions this reply's run rewrote; each keeps the words it had before. */
  changedItems?: string[] | null
  attachments?: AiAttachment[] | null
  /** The files of the exam the assistant prepared in this reply, because the teacher asked for them. */
  files?: AiExamFile[] | null
  /** A request the assistant proposed, sent for the teacher once they agreed; not their own words. */
  agreed?: boolean | null
  permission?: AiReadingPermission | null
  createdAt: string
}

/**
 * The answer key written again (`guide` false: the answer table alone; no `solutions`: the exam's), or its solutions
 * (`guide`) or the whole of it (`all`) taken off.
 */
export type AiAnswerKeyAsk =
  | { action: 'write'; solutions?: AiSolutionStyle; guide?: boolean }
  | { action: 'remove'; part: 'guide' | 'all' }

/** A file of the exam the assistant offers: the page makes it from the sheet when it is downloaded. */
export interface AiExamFile {
  format: 'word' | 'pdf'
  /** With the answer key and solutions after the exam; false: the exam alone. */
  answers: boolean
}

export interface AiSent {
  messageId: string
  jobId: string | null
  /** The run replaces the exam (a new one); false when it changes the exam there is (the assistant, a revise). */
  replaced?: boolean
}

export interface AiQuestionOption {
  label: string
  text: string
  correct?: boolean
}

/** A draft question's words as they were before a rewrite. */
export interface AiQuestionVersion {
  text?: string | null
  passage?: string | null
  explanation?: string | null
  method?: string | null
  options?: AiQuestionOption[] | null
}

/** A question as the AI writes it, and as the draft item stores it. */
export interface AiDraftQuestion {
  partCode?: string | null
  partName?: string | null
  patternCode?: string | null
  patternName?: string | null
  difficulty?: AiDifficulty | string | null
  questionType?: string | null
  hasFigure?: boolean | null
  hasFormula?: boolean | null
  text: string
  passage?: string | null
  explanation?: string | null
  /** The AI could not write this question; it holds its place on the exam with `failure` saying why. */
  failed?: boolean | null
  failure?: string | null
  /** A full solution's method ("Phương pháp giải"); absent from a short one. */
  method?: string | null
  /** A full solution's reason each wrong option is wrong, by option label. */
  eliminations?: Record<string, string> | null
  options?: AiQuestionOption[] | null
  sourceQuestionId?: string | null
  /** Set on a question reused from the bank: the paper it came from. */
  sourceTitle?: string | null
  /** Signed URL of the question figure, present on a reused bank question that has one. */
  imageUrl?: string | null
  /** Signed URL of the figure of the shared passage. */
  passageImageUrl?: string | null
  /** A chart the AI drew data for, shown with the question (Tư duy khoa học). */
  chart?: AiChart | null
  /** The chart of the shared passage; every question of the group carries it. */
  passageChart?: AiChart | null
  /** The words the question had before the AI last rewrote it; absent on one never rewritten. */
  previousVersion?: AiQuestionVersion | null
}

/**
 * Chart data as the server checked it (`ai/compose/ChartSpec` on the backend reads the same JSON, field for field):
 * - bar, line, pie: numbers over labelled categories, one value per category in every series.
 * - function: the graph of one to three functions y = f(x) in the window xMin..xMax by yMin..yMax, with optional
 *   labelled points and asymptotes ({ x: a } is the vertical line x = a, { y: b } the horizontal line y = b), all inside
 *   the window. An expression uses x, numbers with a decimal point, + - * / ^, parentheses, sqrt abs sin cos tan ln
 *   log exp (argument in parentheses), pi and e; ^ groups to the right and binds tighter than a leading minus
 *   (-x^2 is -(x^2)); a product may leave out its * before a name or "(" (2x, 3(x+1), x sin(x)) and then reads like *
 *   and /, left to right; log is base 10, ln natural.
 * - variation: a variation table (bảng biến thiên). `xValues` (2 to 9, increasing, "-∞" first and "+∞" last when
 *   there) head the columns; `signs` is the f'(x) row read left to right, at xValues[0], on the interval to
 *   xValues[1], at xValues[1], and so on (one entry fewer than twice the x values): "", "0" or "||" (undefined) at an
 *   x value, "+", "-" or "0" on an interval; `values` holds f, or its limit, at each x value: "||" where f is
 *   undefined, "a||b" there with its limit a from the left and b from the right. The arrows follow the signs. `name`
 *   ("f", or "y" for the rows y' and y) names the function.
 */
export type AiChart = AiDataChart | AiFunctionChart | AiVariationChart

export interface AiDataChart {
  type: 'bar' | 'line' | 'pie'
  title?: string
  xLabel?: string
  yLabel?: string
  categories: string[]
  series: { name: string; values: number[] }[]
}

export interface AiFunctionChart {
  type: 'function'
  title?: string
  xMin: number
  xMax: number
  yMin: number
  yMax: number
  functions: { expression: string; label?: string }[]
  points?: { x: number; y: number; label?: string }[]
  asymptotes?: ({ x: number } | { y: number })[]
}

export interface AiVariationChart {
  type: 'variation'
  title?: string
  name?: string
  xValues: string[]
  signs: string[]
  values: string[]
}

export interface AiCheckResult {
  passed?: boolean
  needsReview?: boolean
  attempts?: number
  source?: string | null
  reasons?: string[] | null
  warnings?: string[] | null
  skipped?: string[] | null
  labelPattern?: string | null
  labelConfidence?: number | null
  reviewedAnswer?: unknown
  /** The level (DE, TB, KHO) the answer audit judged the question to be; null when it was not judged. */
  auditDifficulty?: string | null
  /** The question waits for review because of its pattern: the closest ones can be offered to pick. */
  patternInDoubt?: boolean
}

/** A pattern of the subject's label set a question may take, and how likely the labelling model finds it (0..1). */
export interface AiPatternChoice {
  code: string
  name: string
  probability: number
  /** The question has this pattern now. */
  current: boolean
}

export interface AiPatternChoices {
  /** Likeliest first. */
  patterns: AiPatternChoice[]
  /** How likely the question is of no pattern of the label set. */
  none: number
}

export interface AiDraftItem {
  id: string
  addedToQuizId?: string | null
  draftId?: string
  sectionCode: string
  groupKey: string | null
  position: number
  question: AiDraftQuestion
  source: AiDraftSource
  kept: boolean
  checkResult: AiCheckResult | null
  createdAt?: string
  updatedAt?: string
  /** Set on this page when the AI rewrote the item ("Sửa câu 2"); grows with each rewrite, never saved. */
  revision?: number
}

export interface AiExamDraftRecord {
  id: string
  conversationId?: string
  name: string
  examFormat: AiExamFormat | string
  status: 'DRAFT' | string
  config?: Record<string, unknown> | null
  createdAt?: string
  updatedAt?: string
}

/** A compose run still queued or going when the draft was read. */
export interface AiActiveRun {
  /** 'agent': the assistant changing the exam there is (a compose request on an exam with questions). */
  mode: 'compose' | 'mock-exam' | 'revise' | 'agent'
  status: 'PENDING' | 'RUNNING'
  progress: string | null
  /** The conversation's last event before the run began: following the stream from it replays this run only. */
  afterEventId: string
}

export interface AiDraftResponse {
  draft: AiExamDraftRecord
  items: AiDraftItem[]
  run?: AiActiveRun | null
  /** A request on an exam that has questions goes to the assistant that reads and changes it, not to a new exam. */
  composeAgent?: boolean
}

export interface AiSendConfig {
  subjectId?: string
  examFormat?: AiExamFormat
  questionCount?: number | 'full'
  difficultyMix?: Partial<Record<AiDifficulty, number>>
  bankRatio?: number
  instruction?: string
  bankSourceId?: string
  /** Full: method, step-by-step solution and why each wrong option is wrong. Short: a few sentences. */
  solutionStyle?: AiSolutionStyle
  /** The questions a revise run rewrites, each with the number the page prints for it. */
  items?: AiRevisedItem[]
  /** Ask mode: the exam on the sheet. */
  document?: AiSheetDocument
  /** Compose mode: the exam on the sheet, for the assistant that changes it. */
  sheet?: AiExamSheet
  /** The teacher agreed to replace the exam on the sheet with a new one. */
  confirmed?: boolean
}

export type AiReadingPermissionAnswer = 'ALLOWED' | 'DECLINED'

export interface AiReadingPermission {
  kind: 'READING_PASSAGES'
  parts: string[]
  passages: number
  request: string
  mode: 'compose' | 'mock-exam'
  config: AiSendConfig
  answer: AiReadingPermissionAnswer | null
}

export interface AiReadingPermissionConfig extends AiSendConfig {
  confirmed: true
  agreed: true
  permissionMessageId: string
  allowReadingPassages: boolean
}

/** The questions on the sheet as the assistant that changes the exam reads them, by the numbers the sheet prints. */
export interface AiExamSheet {
  outline: string
  questions: Array<{ number: number; text: string; itemId?: string; part?: string; group?: string; context?: string }>
  /** The lines outside the questions (header, title, instructions, headings); `cut`: only their first words. */
  blocks?: Array<{
    id: string
    kind: 'header' | 'heading' | 'paragraph'
    text: string
    cut?: boolean
    part?: string
    /** The heading a part starts at: the questions after it are placed by it. */
    opensPart?: boolean
    align?: string
    bold?: boolean
    italic?: boolean
  }>
}

/**
 * A change to the order of the exam the assistant made, for the page to make on the sheet: the questions by their draft
 * item (or, for one the teacher typed, the number the sheet printed before the change).
 */
export interface AiQuestionEdit {
  editId: string
  op: 'remove' | 'move'
  numbers: number[]
  items: Array<string | null>
  /** move: the question the moved ones go after (its number before the change, and its item), or 0 for first in `part`. */
  after?: number
  afterItem?: string
  part?: string
}

/** A line of the sheet outside its questions, as the assistant read it: found by its words, the id breaking a tie. */
export interface AiSheetLine {
  block: string
  from: string
  /** Only the line's first words were read. */
  cut?: boolean
}

/** How a line the assistant writes is set out; what it leaves out stays as it was. */
export interface AiLineFormat {
  align?: 'left' | 'center' | 'right' | 'justify'
  bold?: boolean
  italic?: boolean
}

/** A change to the words outside the questions, or found and replaced in them. */
export type AiTextEdit = { editId: string } & (
  | ({ op: 'text'; text: string } & AiSheetLine & AiLineFormat)
  | ({
      op: 'insert'
      text: string
      kind: 'header' | 'heading' | 'paragraph'
      /** After a line (`block`, `from`), after question `number` (its `item`), or at the start. */
      after: 'start' | 'block' | 'question'
      block?: string
      from?: string
      cut?: boolean
      number?: number
      item?: string
    } & AiLineFormat)
  | { op: 'removeText'; blocks: AiSheetLine[] }
  | { op: 'header' }
  | { op: 'replace'; find: string; replace: string; numbers: number[]; items: Array<string | null>; blocks: AiSheetLine[] }
)

/** A change the assistant made on the exam, for the page to make on the sheet. */
/** The sheet printed one number for two questions: it numbers them 1, 2, 3… in sheet order. */
export interface AiRenumberEdit {
  editId: string
  op: 'renumber'
}

export type AiSheetEdit = AiQuestionEdit | AiTextEdit | AiRenumberEdit

/** What the assistant left for the teacher to agree to before it changes the exam. */
/**
 * `after` on a new exam: the work the teacher asked for on the sheet outside the questions (a header line, a centre's
 * name, instructions), sent as the assistant's next turn once the exam is written.
 */
export type AiConfirmRequest =
  | { action: 'compose'; total: number; kept: number; content: string; after?: string }
  /** A mock of a paper the bank has read: `sourceId` is that paper, `content` the teacher's request for it. */
  | { action: 'mock'; sourceId: string; name: string; total: number; content: string; after?: string }
  | ({ action: 'remove' } & AiQuestionEdit)
  | ({ action: 'import' } & AiPaperImport)

/** A paper attached in the chat to load into the bank: its PDF, its answer key's, and the details printed on it. */
export interface AiPaperImport {
  exam: AiAttachment
  key?: AiAttachment
  title?: string
  year?: number
  round?: string
  answerSource?: 'PUBLISHED_KEY' | 'REFERENCE_KEY'
}

/** Loads into the bank a paper attached in this conversation, as the assistant proposed and the teacher agreed. */
export async function importAiPaper(conversationId: string, paper: AiPaperImport): Promise<BankSource> {
  return requireData(
    await request<BankSource>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/papers`, {
      auth: true,
      method: 'POST',
      body: {
        exam: paper.exam,
        ...(paper.key ? { key: paper.key, answerSource: paper.answerSource ?? 'REFERENCE_KEY' } : {}),
        ...(paper.title ? { title: paper.title } : {}),
        ...(paper.year ? { year: paper.year } : {}),
        ...(paper.round ? { round: paper.round } : {}),
      },
    }),
    'Chưa nạp được đề.'
  )
}

/**
 * A question to rewrite, by the number the sheet prints: its draft item when the AI wrote it, and its words as the
 * sheet shows them (with the passage above as `context`), which a question the teacher typed alone has.
 */
export interface AiRevisedItem {
  itemId?: string
  number: number
  text?: string
  context?: string
}

/** The exam on the teacher's sheet, sent with an ask message so the assistant reads what the teacher sees. */
export interface AiSheetDocument {
  outline: string
  questions: Array<{ number: number; text: string }>
}

export type AiSolutionStyle = 'full' | 'short'

export interface CreateAiConversation {
  title: string
  subjectId?: string
  quizId?: string
}

export type AiStreamStage = 'explore' | 'plan' | 'write' | 'Tra cứu' | string

export type AiStreamEvent =
  | {
      type: 'stage'
      data: {
        stage: AiStreamStage
        status?: 'running' | 'done'
        summary?: string | null
        cells?: number | null
        degraded?: boolean | null
        mimic?: boolean | null
        /** A short set of questions, not an exam: planned without the bank survey, shown as its question patterns. */
        set?: boolean | null
        /** The question patterns a short set got, with how many questions each. */
        patterns?: { name: string; count: number }[] | null
        /** What the plan changed about the request, e.g. a count cut to the exam's size. */
        notes?: string[] | null
        /** A queued run while no AI worker is running: it waits for one to start. */
        paused?: boolean | null
        /** When the server stored this step, in epoch milliseconds (absent from an older server). */
        at?: number
      }
    }
  | { type: 'tool'; data: { tool: string; iteration?: number | null; arguments?: unknown; at?: number } }
  /** The words of an ask answer as they are written: all of model turn `turn` so far. */
  | { type: 'text'; data: { turn: number; text: string } }
  | {
      type: 'slot'
      data: {
        stage: 'write' | string
        status?: 'running' | string
        index: number
        total: number
        /** How many questions the run has saved, this one included; `index` is its place on the paper. */
        done?: number | null
        position?: number | null
        section?: string | null
        group?: string | null
        pattern?: string | null
        difficulty?: AiDifficulty | string | null
        source?: AiDraftSource | string | null
        /** A revise run's slot: the question being rewritten, by its printed number. */
        revise?: boolean
        number?: number
        /** When the server stored this step, in epoch milliseconds (absent from an older server). */
        at?: number
      }
    }
  | {
      type: 'item'
      data: {
        stage: 'write' | string
        status: 'saved' | string
        itemId: string
        section: string
        group?: string | null
        position: number
        source: AiDraftSource
        question: AiDraftQuestion
        check?: AiCheckResult | null
        /** The item was rewritten in place by a revise run; `number` is the "Câu n" it was asked by. */
        revised?: boolean
        number?: number
      }
    }
  | {
      /** Words of the unit (a question or a passage group) the AI is writing, sent as they come. */
      type: 'draft'
      data: {
        unit: number
        section: string
        positions: number[]
        groupKey?: string | null
        attempt: number
        /** The text written since the previous draft event of the unit. */
        text: string
        /** A new attempt: what was shown of the unit so far is dropped. */
        reset?: boolean
        /** The model wrote all of the unit's words; its questions are being checked until they arrive. */
        written?: boolean
      }
    }
  | { type: 'answer'; data: { messageId: string; text: string } }
  /** A question only the sheet holds, rewritten ("Sửa câu 5"): the page writes it over that question. */
  | { type: 'rewrite'; data: { number: number; question: AiDraftQuestion; check?: AiCheckResult | null } }
  | {
      type: 'end'
      data: {
        status: 'DONE' | 'CANCELLED' | string
        written?: number | null
        reused?: number | null
        needsReview?: number | null
        /** The run was stopped and the server put back the exam it replaced (questions and sheet). */
        restored?: boolean
        /** The assistant's turn ended on a change the teacher must agree to first. */
        confirm?: AiConfirmRequest | null
        /** The files of the exam the teacher asked the assistant for. */
        files?: AiExamFile[] | null
        /** What the teacher asked done to the answer key after the exam. */
        answerKey?: AiAnswerKeyAsk | null
      }
    }
  /** The assistant changed the order of the exam: the page makes the same change on the sheet. */
  | { type: 'edit'; data: AiSheetEdit }
  /** `restored`: the run wrote nothing and the server put back the exam it replaced. */
  /** `suggestions`: what the failed run offers to send next (writing the questions it left unwritten). */
  | { type: 'error'; data: { message: string; code?: string; status?: number; restored?: boolean; suggestions?: string[] } }

const BASE = '/api/v1/ai-assistant'
const EVENT_TYPES = new Set(['stage', 'tool', 'slot', 'draft', 'text', 'item', 'rewrite', 'edit', 'answer', 'end', 'error'])
const MAX_RETRIES = 5
const RETRY_MS = 2000

const requireData = <T>(response: { data?: T }, message: string): T => {
  if (response.data === undefined) throw new Error(message)
  return response.data
}

export async function getAiConversations(page = 0, size = 50, quizId?: string): Promise<AiConversationPage> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (quizId) params.set('quizId', quizId)
  return requireData(
    await request<AiConversationPage>(`${BASE}/conversations?${params}`, { auth: true }),
    'Không tải được danh sách cuộc trò chuyện.'
  )
}

export async function createAiConversation(body: CreateAiConversation): Promise<AiConversation> {
  return requireData(
    await request<AiConversation>(`${BASE}/conversations`, { auth: true, method: 'POST', body }),
    'Không tạo được cuộc trò chuyện.'
  )
}

export async function renameAiConversation(id: string, title: string): Promise<void> {
  await request(`${BASE}/conversations/${encodeURIComponent(id)}`, {
    auth: true,
    method: 'PATCH',
    body: { title },
  })
}

/** Records that the exam went out as a file; a quiz or mock exam is recorded by its export. */
export async function publishAiConversation(id: string, as: 'DOCX' | 'PDF'): Promise<AiConversation> {
  return requireData(
    await request<AiConversation>(`${BASE}/conversations/${encodeURIComponent(id)}/publish`, {
      auth: true,
      method: 'POST',
      body: { as },
    }),
    'Không ghi được đề đã xuất bản.'
  )
}

export async function deleteAiConversation(id: string): Promise<void> {
  await request(`${BASE}/conversations/${encodeURIComponent(id)}`, { auth: true, method: 'DELETE' })
}

export async function getAiMessages(conversationId: string): Promise<AiMessage[]> {
  return requireData(
    await request<AiMessage[]>(
      `${BASE}/conversations/${encodeURIComponent(conversationId)}/messages`,
      { auth: true }
    ),
    'Không tải được tin nhắn.'
  )
}

/** What the teacher might ask after the ask answer `messageId`: proposed the first time, then kept with it. */
export async function getAiSuggestions(conversationId: string, messageId: string): Promise<string[]> {
  return requireData(
    await request<string[]>(
      `${BASE}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/suggestions`,
      { auth: true, method: 'POST' }
    ),
    'Không tải được gợi ý.'
  )
}

/** Stores an image or PDF for the next ask question of the conversation; the question names it when sent. */
export async function uploadAiAttachment(conversationId: string, file: File): Promise<AiAttachment> {
  const form = new FormData()
  form.append('file', file)
  return requireData(
    await request<AiAttachment>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/attachments`, {
      auth: true,
      method: 'POST',
      body: form,
      timeoutMs: 60_000,
    }),
    'Không tải tệp lên được.'
  )
}

export async function sendAiMessage(
  conversationId: string,
  body: { content: string; mode: AiAssistantMode; config?: AiSendConfig; attachments?: AiAttachment[]; parentId?: string }
): Promise<AiSent> {
  return requireData(
    await request<AiSent>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/messages`, {
      auth: true,
      method: 'POST',
      body,
    }),
    'Không gửi được tin nhắn.'
  )
}

export async function cancelAiRun(conversationId: string): Promise<boolean> {
  const response = await request<boolean>(
    `${BASE}/conversations/${encodeURIComponent(conversationId)}/cancel`,
    { auth: true, method: 'POST' }
  )
  return response.data === true
}

export async function getAiDraft(conversationId: string): Promise<AiDraftResponse> {
  return requireData(
    await request<AiDraftResponse>(
      `${BASE}/conversations/${encodeURIComponent(conversationId)}/draft`,
      { auth: true }
    ),
    'Không tải được bản nháp đề.'
  )
}

export type AiDocumentMode = 'STRUCTURED' | 'FREE'

/** The editor document of a conversation: Tiptap JSON plus the version the next save must name. */
export interface AiDocument {
  mode: AiDocumentMode
  content: Record<string, unknown> | null
  version: number
  updatedAt: string | null
}

export async function getAiDocument(conversationId: string): Promise<AiDocument> {
  return requireData(
    await request<AiDocument>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/document`, { auth: true }),
    'Không tải được tài liệu đề.'
  )
}

/** Saves over `version`; a newer save from elsewhere is a 409 `ApiError` whose `data` is that newer document. */
export async function saveAiDocument(
  conversationId: string,
  body: { mode: AiDocumentMode; content: Record<string, unknown>; version: number }
): Promise<AiDocument> {
  return requireData(
    await request<AiDocument>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/document`, {
      auth: true,
      method: 'PUT',
      body,
    }),
    'Không lưu được tài liệu đề.'
  )
}

export async function updateAiDraftQuestion(
  conversationId: string,
  itemId: string,
  question: AiDraftQuestion
): Promise<void> {
  await request(
    `${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/items/${encodeURIComponent(itemId)}/question`,
    { auth: true, method: 'PATCH', body: { question } }
  )
}

/** A piece of the sheet the teacher selected, rewritten as they ask ("Nhờ AI sửa"); formulas between $...$. */
export async function rewriteAiSelection(
  conversationId: string,
  body: { selection: string; context?: string; instruction: string }
): Promise<string> {
  const result = requireData(
    await request<{ text: string }>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/rewrite`, {
      auth: true,
      method: 'POST',
      body,
    }),
    'Trợ lý AI chưa sửa được đoạn này.'
  )
  return result.text
}

export async function setAiDraftItemKept(
  conversationId: string,
  itemId: string,
  kept: boolean
): Promise<void> {
  await request(
    `${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/items/${encodeURIComponent(itemId)}/keep`,
    { auth: true, method: 'PATCH', body: { kept } }
  )
}

/** The existing patterns a draft question is closest to; each request asks the labelling model. */
export async function getNearestAiPatterns(conversationId: string, itemId: string): Promise<AiPatternChoices> {
  return requireData(
    await request<AiPatternChoices>(
      `${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/items/${encodeURIComponent(itemId)}/patterns`,
      { auth: true }
    ),
    'Không tìm được nhãn gần nhất.'
  )
}

/** Gives a draft question a pattern of its subject's label set; its words stay. */
export async function setAiDraftItemPattern(
  conversationId: string,
  itemId: string,
  patternCode: string
): Promise<AiDraftItem> {
  return requireData(
    await request<AiDraftItem>(
      `${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/items/${encodeURIComponent(itemId)}/pattern`,
      { auth: true, method: 'PUT', body: { patternCode } }
    ),
    'Không gán được nhãn cho câu này.'
  )
}

export async function reorderAiDraftItems(
  conversationId: string,
  sectionCode: string,
  itemIds: string[]
): Promise<void> {
  await request(`${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/items/reorder`, {
    auth: true,
    method: 'PUT',
    body: { sectionCode, itemIds },
  })
}

export async function addAiDraftItem(
  conversationId: string,
  body: { sectionCode: string; groupKey?: string | null; question: AiDraftQuestion }
): Promise<AiDraftItem | null> {
  const response = await request<AiDraftItem>(
    `${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/items`,
    { auth: true, method: 'POST', body }
  )
  return response.data ?? null
}

export async function removeAiDraftItem(conversationId: string, itemId: string): Promise<void> {
  await request(
    `${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/items/${encodeURIComponent(itemId)}`,
    { auth: true, method: 'DELETE' }
  )
}

/** Where a draft question stands with the question bank: its subject there and the bank question it became. */
export interface AiBankLink {
  itemId: string
  /** Null when no subject is known for the question: it cannot be saved. */
  subjectId: string | null
  /** Null until the question is saved to the bank. */
  questionId: string | null
}

export type AiBankResult = 'SAVED' | 'ALREADY_SAVED' | 'SKIPPED'

/** One draft question after "Lưu vào ngân hàng": the bank question it is, or why it was left out. */
export interface AiBankItem {
  itemId: string
  result: AiBankResult
  questionId: string | null
  reason: string | null
}

export async function getAiDraftBankLinks(conversationId: string): Promise<AiBankLink[]> {
  const result = requireData(
    await request<{ items: AiBankLink[] }>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/bank`, {
      auth: true,
    }),
    'Không tải được trạng thái lưu vào ngân hàng.'
  )
  return result.items ?? []
}

/** Saves the questions to the bank, in review; without `itemIds`, every question the draft keeps. */
export async function saveAiDraftToBank(conversationId: string, itemIds?: string[]): Promise<AiBankItem[]> {
  const result = requireData(
    await request<{ items: AiBankItem[] }>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/bank`, {
      auth: true,
      method: 'POST',
      body: itemIds ? { itemIds } : {},
      timeoutMs: 120_000,
    }),
    'Không lưu được câu hỏi vào ngân hàng.'
  )
  return result.items ?? []
}

export type AiQuizTarget = 'PLACEMENT' | 'EXAM' | 'CHAPTER' | 'LESSON' | 'QUICK'

/** Where the new quiz hangs (EXAM: a main course; CHAPTER: a chapter; LESSON, QUICK: a lesson) and what it takes. */
export interface AiQuizExport {
  type: AiQuizTarget
  courseId?: string
  chapterId?: string
  lessonId?: string
  title?: string
  durationMinutes?: number
  /** Without it, every written question the draft keeps. */
  itemIds?: string[]
}

/** The draft quiz made from the exam, and the questions left out with why. */
interface AiAppendedQuiz {
  quizId: string
  questionCount: number
  skipped: Array<{ itemId: string; reason: string }>
}

export interface AiExportedQuiz extends AiAppendedQuiz {
  type: AiQuizTarget
  title: string
}

export interface AiQuizAppend {
  quizId: string
  itemIds: string[]
}

export function exportAiDraftToQuiz(conversationId: string, body: AiQuizExport): Promise<AiExportedQuiz>
export function exportAiDraftToQuiz(conversationId: string, body: AiQuizAppend): Promise<AiAppendedQuiz>
export async function exportAiDraftToQuiz(conversationId: string, body: AiQuizExport | AiQuizAppend): Promise<AiAppendedQuiz> {
  const append = 'quizId' in body
  if (append) assertQuizWriteAccess()
  return requireData(
    await request<AiAppendedQuiz>(`${BASE}/conversations/${encodeURIComponent(conversationId)}/draft/quiz`, {
      auth: true,
      guardIdentity: append,
      method: 'POST',
      body,
      timeoutMs: 120_000,
    }),
    'Không xuất được đề thành quiz.'
  )
}

/** The stream cannot be followed (forbidden, gone, or kept failing): the caller stops waiting on it. */
export class AiStreamUnavailable extends Error {}
class Ended extends Error {}
class TryAgain extends Error {}

export interface AiStreamOptions {
  /** The last event already handled; the server replays what came after it. */
  after?: string | null
  signal: AbortSignal
  onEvent: (event: AiStreamEvent, id: string | null) => void
  /** The connection is open and the replay has started. */
  onOpen?: () => void
  /** True while reading the replay of older runs: their end/error must not close the connection. */
  isReplaying?: () => boolean
}

/**
 * Follows a conversation's stream (stage, tool, slot, item, answer, end, error). Every event carries a persisted id, so a
 * dropped connection reconnects from the last one it saw. Resolves at `end`/`error` or when `signal` aborts; rejects with
 * {@link AiStreamUnavailable} when the stream cannot be followed.
 */
export async function followAiConversation(
  conversationId: string,
  { after, signal, onEvent, onOpen, isReplaying }: AiStreamOptions
): Promise<void> {
  let retries = 0
  try {
    await fetchEventSource(
      `${API_BASE_URL}${BASE}/conversations/${encodeURIComponent(conversationId)}/stream`,
      {
        signal,
        openWhenHidden: true,
        headers: after ? { 'Last-Event-ID': after } : undefined,
        // the token is read at each connection, so one refreshed meanwhile is used
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            credentials: 'same-origin',
            headers: {
              ...(init?.headers as Record<string, string>),
              Authorization: `Bearer ${getAccessToken() ?? ''}`,
            },
          }),
        async onopen(response) {
          if (response.ok && response.headers.get('content-type')?.startsWith(EventStreamContentType)) {
            retries = 0
            onOpen?.()
            return
          }
          if (response.status === 401 && (await refreshAfterUnauthorized())) throw new TryAgain()
          throw new AiStreamUnavailable(`stream answered ${response.status}`)
        },
        onmessage(message) {
          if (!EVENT_TYPES.has(message.event) || !message.data) return
          let event: AiStreamEvent
          try {
            event = { type: message.event, data: JSON.parse(message.data) } as AiStreamEvent
          } catch {
            return
          }
          onEvent(event, message.id || null)
          if ((event.type === 'end' || event.type === 'error') && !isReplaying?.()) throw new Ended()
        },
        onclose() {
          // the server closed before an end (its time limit): connect again from the last id
          throw new TryAgain()
        },
        onerror(error) {
          if (error instanceof Ended || error instanceof AiStreamUnavailable) throw error
          retries += 1
          if (retries > MAX_RETRIES) throw new AiStreamUnavailable('the stream kept failing')
          return RETRY_MS
        },
      }
    )
  } catch (error) {
    if (error instanceof Ended || signal.aborted) return
    throw error instanceof AiStreamUnavailable ? error : new AiStreamUnavailable(String(error))
  }
}
