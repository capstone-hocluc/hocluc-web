import type {
  AiAttachment,
  AiAssistantMode,
  AiChart,
  AiCheckResult,
  AiDifficulty,
  AiDraftItem,
  AiDraftQuestion,
  AiExamDraftRecord,
  AiExamFile,
  AiExamFormat,
  AiReadingPermission,
  AiReadingPermissionConfig,
} from '../../../services/aiAssistantService'

export type AiTraceState = 'done' | 'running' | 'pending'

/**
 * When a step started and finished, in epoch milliseconds, as far as it was seen: a step first seen already finished
 * has neither, a step still going has no `completedAt`.
 */
export interface AiStepTimes {
  startedAt?: number
  completedAt?: number
}

/** One tool call or one progress line inside a trace stage. */
export interface AiTraceItem extends AiStepTimes {
  id: string
  label: string
  detail?: string
  /** The tool the step used, for its icon: a tool's name, `slot` for a question being written, `read_part` for a part read. */
  tool?: string
  state?: AiTraceState
}

/** A stage of a run: explore, plan, write each question, look things up. */
export interface AiTraceStage extends AiStepTimes {
  id: string
  title: string
  detail?: string
  /** What the plan changed about the request (a count cut to the exam's size, say), one line each. */
  notes?: string[]
  items?: AiTraceItem[]
  state?: AiTraceState
}

export interface AiChatMessage {
  id: string
  /** The message this one follows, as the server keeps it; none on older messages, which follow the one before. */
  parentId?: string | null
  /** What the teacher might ask after this ask answer, as the server kept them. */
  suggestions?: string[]
  /** This reply asks the teacher a question: its suggestions are the answers to pick from, or they type their own. */
  asksTeacher?: boolean
  /** The teacher may pick several of the answers at once. */
  asksMultiple?: boolean
  /** The first answer is the one the assistant recommends, `recommendReason` saying why. */
  asksRecommended?: boolean
  recommendReason?: string
  /** The draft questions this reply's run rewrote; each keeps the words it had before. */
  changedItems?: string[]
  /** The images and PDFs the teacher attached to this question. */
  attachments?: AiAttachment[]
  role: 'user' | 'assistant'
  body: string
  createdAt: string
  /** The piece of the sheet the teacher's words are about ("Nhờ AI sửa"), formulas between $…$. */
  quote?: string
  /** A reply the page wrote itself (a piece of the sheet rewritten): nothing to copy or ask again. */
  pageReply?: boolean
  mode?: AiAssistantMode
  /** One line per think/tool step of an ask reply. */
  trace?: string[]
  /** The live stages of a compose or mock-exam run. */
  stages?: AiTraceStage[]
  /** Questions this turn put on the paper; the chat links to them instead of printing them. */
  addedItemIds?: string[]
  /** The files of the exam the teacher asked the assistant for in this turn. */
  files?: AiExamFile[]
  error?: boolean
  /** The run was stopped by the teacher; the questions written until then stay. */
  stopped?: boolean
  /** An error of a send, with the words that can be sent again. */
  retryText?: string
  /** The send that failed was a request the teacher agreed to: "Thử lại" sends it as it went, from the paper it named. */
  retryAgreed?: { bankSourceId?: string; permissionConfig?: AiReadingPermissionConfig }
  /**
   * A request the assistant proposed, sent for the teacher once they agreed: its reply already said it, so the chat
   * keeps it out of sight.
   */
  agreed?: boolean
  permission?: AiReadingPermission
  /**
   * The question "Bạn muốn soạn môn nào?" asks: the words it was asked about, and the subjects to answer it. Once a
   * later send has taken its place it is `answered`: it stays a question in the thread, its subjects no longer offered.
   */
  subjectChoices?: { text: string; subjects: { id: string; name: string }[]; whole: boolean; answered?: boolean }
}

export interface ExamPaperOption {
  id: string
  label: string
  text: string
  correct: boolean
}

/** A question's words as they were before the AI rewrote it, read as the paper reads the question now. */
export interface ExamQuestionVersion {
  prompt: string
  passage: string | null
  options: ExamPaperOption[]
  /** The method line and the worked solution, as the answer section shows them. */
  solution: string
}

export interface ExamPaperQuestion {
  id: string
  partId: string
  groupId: string | null
  position: number
  /** The number printed on the paper it was read from; set only for a loaded paper, whose numbers may skip. */
  printedNumber?: number
  prompt: string
  passage: string | null
  options: ExamPaperOption[]
  explanation: string
  /** "Phương pháp giải" of a full solution; empty for a short one. */
  method: string
  /** Why each wrong option is wrong (full solution), by option label. */
  eliminations: Record<string, string>
  difficulty: AiDifficulty
  /** The level the AI's check judged the question to be, which may differ from `difficulty`; null when not judged. */
  estimatedDifficulty?: AiDifficulty | null
  patternCode: string | null
  patternName: string | null
  /** The bank paper a reused question came from. */
  sourceTitle: string | null
  imageUrl: string | null
  passageImageUrl: string | null
  /** A chart drawn from the AI's data, shown under the question. */
  chart: AiChart | null
  source: 'ai' | 'bank' | 'manual'
  /** False while the teacher has not accepted an AI or bank question yet. */
  kept: boolean
  needsReview: boolean
  /** It waits for review because of its pattern, which the teacher can pick among the closest ones. */
  patternInDoubt?: boolean
  /** What the check found, faults then warnings, once each. */
  reasons: string[]
  /** The check's faults: what is wrong with the question. */
  faults?: string[]
  /** The check's warnings: what it could not confirm, or only doubts. */
  warnings?: string[]
  /** How many times the AI rewrote the question on this page ("Sửa câu 2"); 0 when it never did. */
  revision: number
  /** The words the question had before the AI last rewrote it; null when it never did. */
  previous?: ExamQuestionVersion | null
  /** Why the AI could not write the question, which holds its place and number; null for a written one. */
  failure: string | null
}

export interface ExamPaperPart {
  id: string
  title: string
  /** The "1.1" style label printed before a sub-part heading. */
  code: string | null
  /** The larger section this part belongs to; consecutive parts share a paper heading. */
  parentTitle: string | null
  /** The number of the first question of the part on a full paper. */
  firstNumber: number | null
  targetCount: number | null
}

export interface ExamPaperGroup {
  id: string
  partId: string
  instruction: string | null
  passage: string | null
  passageImageUrl: string | null
  /** The chart of the shared passage, shown under it. */
  chart: AiChart | null
}

export interface ExamPaper {
  id: string
  title: string
  durationMinutes: number | null
  examFormat: AiExamFormat | string
  /** The request was for an exam over every part of the format, in full or cut down in proportion, not for a set of questions. */
  whole?: boolean
  parts: ExamPaperPart[]
  groups: ExamPaperGroup[]
  questions: ExamPaperQuestion[]
}

export const EXAM_FORMATS: { id: AiExamFormat; label: string }[] = [
  { id: 'VACT_2025', label: 'VACT 2025' },
  { id: 'VACT_2018', label: 'VACT 2018' },
]

const VACT_2025_PARTS: ExamPaperPart[] = [
  { id: 'P1.1', title: 'Tiếng Việt', code: '1.1', parentTitle: 'Phần 1. Sử dụng ngôn ngữ', firstNumber: 1, targetCount: 30 },
  { id: 'P1.2', title: 'Tiếng Anh', code: '1.2', parentTitle: 'Phần 1. Sử dụng ngôn ngữ', firstNumber: 31, targetCount: 30 },
  { id: 'P2', title: 'Phần 2. Toán học', code: null, parentTitle: null, firstNumber: 61, targetCount: 30 },
  { id: 'P3.1', title: 'Logic, phân tích số liệu', code: '3.1', parentTitle: 'Phần 3. Tư duy khoa học', firstNumber: 91, targetCount: 12 },
  { id: 'P3.2', title: 'Suy luận khoa học', code: '3.2', parentTitle: 'Phần 3. Tư duy khoa học', firstNumber: 103, targetCount: 18 },
]

const GENERIC_PARTS: ExamPaperPart[] = [
  { id: 'ALL', title: 'Toàn bộ đề', code: null, parentTitle: null, firstNumber: 1, targetCount: null },
]

/** The title of an exam part by the code the AI reports it under; undefined for a code with no name to show. */
export function sectionLabel(code: string | null | undefined): string | undefined {
  const part = VACT_2025_PARTS.find((item) => item.id === code)
  if (part) return part.title.replace(/^Phần \d+\.\s*/, '')
  // A short upper-case code ("TV", "P7") is the AI's own label; a name is shown as it is.
  return code && !/^[A-Z0-9._-]{1,6}$/.test(code) ? code : undefined
}

const DIFFICULTIES: readonly AiDifficulty[] = ['DE', 'TB', 'KHO']

export const DIFFICULTY_LABELS: Record<AiDifficulty, string> = {
  DE: 'Dễ',
  TB: 'Trung bình',
  KHO: 'Khó',
}

export function formatLabel(format: string | null | undefined) {
  return EXAM_FORMATS.find((item) => item.id === format)?.label ?? 'Toàn bộ đề'
}

function layoutParts(format: string | null | undefined): ExamPaperPart[] {
  return format === 'VACT_2025' ? VACT_2025_PARTS : GENERIC_PARTS
}

function difficultyOf(value: string | null | undefined): AiDifficulty {
  return levelOf(value) ?? 'TB'
}

function levelOf(value: string | null | undefined): AiDifficulty | null {
  return DIFFICULTIES.includes(value as AiDifficulty) ? (value as AiDifficulty) : null
}

/** Whether `level` is easier (negative) or harder (positive) than `than`. */
export function compareDifficulty(level: AiDifficulty, than: AiDifficulty) {
  return DIFFICULTIES.indexOf(level) - DIFFICULTIES.indexOf(than)
}

function findings(values: readonly (string | null | undefined)[] | null | undefined): string[] {
  return [...new Set((values ?? []).filter((value): value is string => Boolean(value?.trim())))]
}

function reviewReasons(check: AiCheckResult | null | undefined): string[] {
  if (!check) return []
  return findings([...(check.reasons ?? []), ...(check.warnings ?? [])])
}

/** An option's words without a label the AI repeated in them ("A. 2019, 2021" under label A, printed "A. A. …"). */
function withoutLabel(text: string, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const stripped = text.trim().replace(new RegExp(`^${escaped}\\s*[.):]\\s*`, 'i'), '')
  return stripped || text.trim()
}

function optionsOf(item: AiDraftItem) {
  return (item.question.options ?? [])
    .filter((option) => option && typeof option.label === 'string')
    .map((option, index) => {
      const label = option.label || String.fromCharCode(65 + index)
      return {
        id: `${item.id}-${option.label || index}`,
        label,
        text: withoutLabel(option.text ?? '', label),
        correct: option.correct === true,
      }
    })
}

/** The answer section's words: the method line, then the worked solution. */
export function solutionOf(method: string | null | undefined, explanation: string | null | undefined): string {
  return [method, explanation].map((part) => part?.trim() ?? '').filter(Boolean).join('\n')
}

function versionOf(item: AiDraftItem): ExamQuestionVersion | null {
  const before = item.question.previousVersion
  if (!before || !before.text?.trim()) return null
  return {
    prompt: before.text,
    passage: before.passage?.trim() ? before.passage : null,
    options: (before.options ?? [])
      .filter((option) => option && typeof option.label === 'string')
      .map((option, index) => {
        const label = option.label || String.fromCharCode(65 + index)
        return { id: `${item.id}-before-${label}`, label, text: withoutLabel(option.text ?? '', label), correct: option.correct === true }
      }),
    solution: solutionOf(before.method, before.explanation),
  }
}

function eliminationsOf(value: Record<string, string> | null | undefined): Record<string, string> {
  if (!value || typeof value !== 'object') return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && Boolean(entry[1].trim()))
  )
}

const FAILED_REASON = 'trợ lý AI chưa soạn được'

/**
 * What the exam prints in place of a question the AI could not write. It keeps its number, so no question goes missing
 * unnoticed; one short line, since a run that broke off leaves many: the chat says why once, and offers to write them.
 */
export const FAILED_PROMPT = '⚠ Chưa soạn được câu này.'

/** The group id of a question's own passage (one that belongs to no shared group). */
export const soloGroupId = (itemId: string) => `solo:${itemId}`

export const isSoloGroup = (groupId: string | null | undefined) => Boolean(groupId?.startsWith('solo:'))

/**
 * A question outside any group that carries its own passage, figure of it or chart of it (a bank question whose
 * paper gave it a reading text, a function or rules to work from): a group of its own, so the passage is printed above
 * it as a shared passage is. Null for a question without one.
 */
function soloGroupOf(item: AiDraftItem): ExamPaperGroup | null {
  if (item.groupKey) return null
  const passage = item.question.passage?.trim() ? item.question.passage : null
  const passageImageUrl = item.question.passageImageUrl?.trim() || null
  const chart = item.question.passageChart ?? null
  if (!passage && !passageImageUrl && !chart) return null
  return { id: soloGroupId(item.id), partId: item.sectionCode, instruction: null, passage, passageImageUrl, chart }
}

/** A request for more questions than this is for an exam; up to it, for a set. The server's short set ends at the same number. */
const SET_MAX = 20
const FULL_MINUTES = 150
const FULL_QUESTIONS = 120

/**
 * Whether the request was for an exam over every part of the format, as the server composes it: no subject named and
 * no count, the whole paper, or a count past a set of questions ("đề 60 câu" is half of every part). An exam imitating
 * a loaded paper is as long as that paper when no count was asked, so it is an exam once it holds (`written`) more
 * than a set.
 */
function wholeFormat(config: Record<string, unknown> | null | undefined, written = 0): boolean {
  if (!config) return false
  if (Array.isArray(config.subjectIds) && config.subjectIds.length > 0) return false
  const count = config.questionCount
  if (count == null || count === '' || count === 'full') return config.bankSourceId ? written > SET_MAX : true
  return typeof count === 'number' && count > SET_MAX
}

/**
 * The time of a full paper, and of an exam cut down from it at the same pace (60 of 120 questions: 75 minutes), as the
 * server gives it. An exam imitating a loaded paper keeps the full time: its length is that paper's, not the count's.
 * A set of questions prints no time: it is not the format's paper, and the questions it grows by would leave a time
 * written for its first ones wrong.
 */
function examMinutes(config: Record<string, unknown> | null | undefined, whole: boolean): number | null {
  if (!whole) return null
  const count = config?.questionCount
  return typeof count === 'number' && !config?.bankSourceId
    ? Math.ceil((FULL_MINUTES * Math.min(count, FULL_QUESTIONS)) / FULL_QUESTIONS)
    : FULL_MINUTES
}

// "2.1. Toán học", "Phần 2. Toán học": the format's number before a part's name.
const FORMAT_NUMBER = /^(?:phần\s+)?\d+(?:\.\d+)*\.?\s*/i

/** A part of a set of questions: its name without the format's number, and no section above it. */
function setPart(part: ExamPaperPart): ExamPaperPart {
  return { ...part, title: part.title.replace(FORMAT_NUMBER, '').trim() || part.title, code: null, parentTitle: null }
}

/** The draft the backend stores, as the A4 paper prints it. */
export function buildPaper(
  record: AiExamDraftRecord | null,
  items: readonly AiDraftItem[],
  title: string
): ExamPaper {
  const format = record?.examFormat ?? 'VACT_2025'
  // The exam format's own headings stay as written; partName only names a part the format does not know.
  const partNames = new Map<string, string>()
  for (const item of items) {
    const name = item.question.partName?.trim()
    if (name && !partNames.has(item.sectionCode)) partNames.set(item.sectionCode, name)
  }
  const whole = wholeFormat(record?.config, items.length)
  // A set of questions ("10 câu Toán", then "thêm 2 câu Tiếng Anh") is not the format's paper: its parts are headed by
  // their subject alone, not by the format's numbers and sections ("2.1. Toán học", "Phần 2. Toán học"). An exam that
  // a small request added to ("Thêm 1 câu Toán") holds more than a set and keeps them.
  const smallSet = !whole && items.length <= SET_MAX
  const parts = [...layoutParts(format)]
  const known = new Set(parts.map((part) => part.id))

  // A format this screen has no part list for: its parts in the order of their codes (P1.2 before P2.1), not in the
  // order their questions arrived.
  const unlisted = [...new Set(items.map((item) => item.sectionCode))]
    .filter((id) => !known.has(id))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  for (const id of unlisted) {
    parts.push({ id, title: partNames.get(id) ?? id, code: null, parentTitle: null, firstNumber: null, targetCount: null })
  }

  const groupMap = new Map<string, ExamPaperGroup>()
  for (const item of items) {
    const solo = soloGroupOf(item)
    if (solo) {
      groupMap.set(solo.id, solo)
      continue
    }
    if (!item.groupKey) continue
    const passageImageUrl = item.question.passageImageUrl?.trim() || null
    const passageChart = item.question.passageChart ?? null
    const group = groupMap.get(item.groupKey)
    if (group) {
      // A question still unwritten carries no passage: the group's comes from one that has it.
      if (!group.passage && item.question.passage?.trim()) group.passage = item.question.passage
      if (!group.passageImageUrl && passageImageUrl) group.passageImageUrl = passageImageUrl
      if (!group.chart && passageChart) group.chart = passageChart
      continue
    }
    groupMap.set(item.groupKey, {
      id: item.groupKey,
      partId: item.sectionCode,
      instruction: null,
      passage: item.question.passage?.trim() ? item.question.passage : null,
      passageImageUrl,
      chart: passageChart,
    })
  }

  const questions = [...items]
    .sort((a, b) => {
      const section = parts.findIndex((part) => part.id === a.sectionCode) - parts.findIndex((part) => part.id === b.sectionCode)
      return section || (a.position ?? 0) - (b.position ?? 0) || a.id.localeCompare(b.id)
    })
    .map((item): ExamPaperQuestion => ({
      id: item.id,
      partId: item.sectionCode,
      groupId: item.groupKey ?? (groupMap.has(soloGroupId(item.id)) ? soloGroupId(item.id) : null),
      position: item.position ?? 0,
      prompt: item.question.failed ? FAILED_PROMPT : (item.question.text ?? ''),
      passage: item.question.passage?.trim() ? item.question.passage : null,
      options: optionsOf(item),
      explanation: item.question.explanation ?? '',
      method: item.question.method?.trim() ?? '',
      eliminations: eliminationsOf(item.question.eliminations),
      difficulty: difficultyOf(item.question.difficulty),
      estimatedDifficulty: levelOf(item.checkResult?.auditDifficulty),
      patternCode: item.question.patternCode?.trim() || null,
      patternName: item.question.patternName?.trim() || null,
      sourceTitle: item.question.sourceTitle?.trim() || null,
      imageUrl: item.question.imageUrl?.trim() || null,
      passageImageUrl: item.question.passageImageUrl?.trim() || null,
      chart: item.question.chart ?? null,
      source: item.source === 'AI' ? 'ai' : item.source === 'BANK' ? 'bank' : 'manual',
      kept: item.kept,
      needsReview: item.checkResult?.needsReview === true,
      patternInDoubt: item.checkResult?.patternInDoubt === true,
      reasons: reviewReasons(item.checkResult),
      faults: findings(item.checkResult?.reasons),
      warnings: findings(item.checkResult?.warnings),
      revision: item.revision ?? 0,
      previous: versionOf(item),
      failure: item.question.failed ? item.question.failure?.trim() || FAILED_REASON : null,
    }))

  return {
    id: record?.id ?? 'draft',
    title: title || record?.name || 'Đề thi mới',
    durationMinutes: examMinutes(record?.config, whole),
    examFormat: format,
    whole,
    parts: smallSet ? parts.map(setPart) : parts,
    groups: [...groupMap.values()],
    questions,
  }
}

/**
 * Numbers the questions 1, 2, 3… part after part. A paper holding only some parts (ten Toán questions) starts at
 * Câu 1 instead of at the part's place in the full format; a full paper gets the same numbers either way.
 */
export function questionNumbers(paper: ExamPaper): Map<string, number> {
  const numbers = new Map<string, number>()
  let next = 1
  for (const part of paper.parts) {
    paper.questions
      .filter((question) => question.partId === part.id)
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      .forEach((question) => numbers.set(question.id, question.printedNumber ?? next++))
  }
  for (const question of paper.questions) {
    if (!numbers.has(question.id)) numbers.set(question.id, question.printedNumber ?? next++)
  }
  return numbers
}

/** A blank question the manual add button puts in the draft; its editor opens right away. */
export function emptyManualQuestion(): AiDraftQuestion {
  return {
    difficulty: 'TB',
    questionType: 'SINGLE_CHOICE',
    hasFigure: false,
    text: 'Câu hỏi mới',
    passage: '',
    explanation: '',
    options: ['A', 'B', 'C', 'D'].map((label) => ({
      label,
      text: '',
      correct: label === 'A',
    })),
  }
}
