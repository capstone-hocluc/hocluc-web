import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type {
  QuizSheetQuestion,
  QuizSheetSave,
  SaveTeacherQuestionRequest,
  TeacherQuestionType,
  TeacherQuizEditor,
  TeacherQuizQuestion,
  TeacherQuizSection,
  TeacherQuizSectionSpec,
} from '../../../../services/teacherQuizService'
import { blockText } from '../../exam-doc/doc-snapshot'
import { DEFAULT_LEAD, END_LINE, QUESTION_LINE, TAIL_HEADING } from '../../exam-doc/exam-lines'
import { OPTION_LINE } from '../../exam-doc/nodes/answer-marks'
import { pipeTablePieces, pipeTableText } from '../../../ui/pipe-tables'
import { runText } from '../paper/sheet-words'

/*
 * A quiz written freely on the A4 sheet, read back as the questions, passages and parts it holds:
 * - "Câu n." starts a question; its stem runs to its options (a choice grid, or "A. …" lines), the next question, a
 *   heading, a passage or the end line. An option marked right carries `examCorrect`.
 * - A question line carries `examItem`: the quiz question's id, or a key (`new-…`) until the save gives it an id.
 * - A passage's lead line carries `examGroup`, a part's heading `examPart`, named the same way.
 * - Everything else (the cover, instructions, formatting, a heading of no part) belongs to the sheet alone.
 * Nothing after the end line or the answer key is read.
 */

export const KEY_PREFIX = 'new-'
export const newKey = () => `${KEY_PREFIX}${crypto.randomUUID()}`
const isKey = (value: unknown): value is string => typeof value === 'string' && value.startsWith(KEY_PREFIX)

type Tag = 'examItem' | 'examGroup' | 'examPart'

/** A tag the save must write onto the sheet first: a question typed without one, or one named twice. */
export interface SheetRetag {
  pos: number
  attr: Tag
  value: string
}

/** Why a question of the sheet is not saved as it reads now (it keeps what was saved before, if anything). */
export interface SheetProblem {
  number: number
  message: string
  /** Where its "Câu n." line starts. */
  pos: number
}

/** A question as the sheet reads now, for the answer key and the list of questions. */
export interface ReadQuestion {
  ref: string
  number: number
  pos: number
  /** The part it stands in (id or key), or null. */
  part: string | null
  options: Array<{ label: string; text: string; correct: boolean }>
  saved: TeacherQuizQuestion | null
  /** Saved as it reads (false: a problem keeps it out, or keeps the saved words). */
  valid: boolean
}

export interface ReadSheet {
  request: Omit<QuizSheetSave, 'version' | 'content'>
  /** The id or key of each section of `request.sections`, parents before their children, in order. */
  sectionRefs: string[]
  /** Part titles by id or key, for the answer key's headings. */
  partTitles: Map<string, string>
  questions: ReadQuestion[]
  retags: SheetRetag[]
  problems: SheetProblem[]
}

interface Block {
  node: ProseMirrorNode
  pos: number
}

interface GroupRead {
  ref: string
  instruction: string
  passage: string[]
  /** Questions met under it on the sheet, before a line of other words ended it. */
  seen: number
  /** Still taking questions, as they are placed in order. */
  open: boolean
  members: number
}

interface PartRead {
  ref: string
  title: string
  parent: { id: string; title: string } | null
}

/** The first block after the questions: the end line, the answer key, or a marking scheme heading. */
function endsQuestions(node: ProseMirrorNode) {
  if (node.attrs.examKey) return true
  const text = node.textContent.trim()
  if (node.type.name === 'heading') return END_LINE.test(text) || TAIL_HEADING.test(text)
  return node.type.name === 'paragraph' && END_LINE.test(text)
}

const questionLine = (node: ProseMirrorNode) =>
  node.type.name === 'paragraph' ? QUESTION_LINE.exec(node.textContent) : null

/** "Câu 3. " with the spaces after it: what of the line is not the stem. */
function prefixLength(node: ProseMirrorNode, match: RegExpExecArray) {
  const rest = node.textContent.slice(match[0].length)
  return match[0].length + (rest.length - rest.trimStart().length)
}

/** A picture link a question can keep: a stored file, not a picture pasted into the sheet as data. */
function storedPicture(src: unknown): string | null {
  return typeof src === 'string' && /^https?:\/\//u.test(src) && src.length <= 2000 ? src : null
}

/** A picture link without the signature the ones to our own files carry: it is another one each time the quiz is read. */
const unsigned = (link: string | null | undefined) => link?.replace(/\?.*\bX-Amz-.*$/u, '')

const CHOICE = new Set<TeacherQuestionType>(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'])

function typeOf(options: ReadQuestion['options'], saved: TeacherQuizQuestion | null): TeacherQuestionType {
  if (options.length >= 2) {
    if (options.filter((option) => option.correct).length > 1) return 'MULTIPLE_CHOICE'
    return saved && CHOICE.has(saved.questionType) ? saved.questionType : 'SINGLE_CHOICE'
  }
  return saved && !CHOICE.has(saved.questionType) ? saved.questionType : 'LONG_ANSWER'
}

/**
 * A block as the text a question or passage stores, the way the sheet was written from it: a paragraph with its marks
 * and formulas, a table as a Markdown pipe table with its `|---|` rule (without it the rows read back as plain lines).
 */
function storedText(node: ProseMirrorNode): string {
  if (node.type.name === 'paragraph') return runText(node)
  if (node.type.name !== 'table') return blockText(node)
  const rows: string[][] = []
  node.forEach((row) => {
    const cells: string[] = []
    row.forEach((cell) => {
      const lines: string[] = []
      cell.forEach((block) => lines.push(storedText(block)))
      cells.push(lines.join(' ').replace(/\n/g, ' ').trim())
    })
    rows.push(cells)
  })
  return pipeTableText(rows)
}

/** Text as the sheet shows it: a table reads the same however its rows and rule were spaced. */
const asShown = (text: string) => pipeTablePieces(text.trim())
  .map((piece) => (piece.kind === 'table' ? pipeTableText([piece.header, ...piece.body]) : piece.text))
  .join('\n')

/** Whether the saved question already says this; then the save sends its id alone and its skill labels stay. */
function unchanged(saved: TeacherQuizQuestion, next: SaveTeacherQuestionRequest) {
  const sameWords = saved.questionText.trim() === next.questionText || asShown(saved.questionText) === asShown(next.questionText)
  if (!sameWords || saved.questionType !== next.questionType) return false
  if (next.imageUrl !== undefined) return false
  if (!next.options) return true
  const options = [...saved.options].sort((a, b) => a.sequence - b.sequence)
  return options.length === next.options.length &&
    options.every((option, index) => option.text.trim() === next.options?.[index].text && option.correct === next.options?.[index].correct)
}

/**
 * The quiz the sheet holds, as a save of it sends it (`saved` is the quiz as last saved). A question that cannot be
 * saved as it reads (no words yet, an empty option) is listed in `problems`: a saved one keeps its saved words, a new
 * one waits on the sheet until it can be.
 */
export function readQuizSheet(doc: ProseMirrorNode, saved: TeacherQuizEditor): ReadSheet {
  const blocks: Block[] = []
  doc.forEach((node, pos) => blocks.push({ node, pos }))
  const known = new Map(saved.questions.map((question) => [question.id, question]))
  const knownGroups = new Set(saved.groups.map((group) => group.id))
  const savedLeads = new Map(saved.groups.map((group) => [group.id, group.instruction?.trim() ?? '']))
  const parentOf = new Map<string, { id: string; title: string } | null>()
  // The sheet writes a part's heading only: its subject and suggested minutes go back as saved, or the save clears them.
  const unwritten = new Map<string, Pick<TeacherQuizSectionSpec, 'categoryId' | 'suggestedMinutes'>>()
  const savedTitles = new Map<string, string>()
  const keep = (section: TeacherQuizSection) => {
    unwritten.set(section.id, {
      ...(section.categoryId ? { categoryId: section.categoryId } : {}),
      ...(section.suggestedMinutes ? { suggestedMinutes: section.suggestedMinutes } : {}),
    })
    savedTitles.set(section.id, section.title)
  }
  // A part's heading is printed in capitals: while it still reads as the saved title, that title goes back unchanged.
  const titleOf = (ref: string, heading: string) => {
    const title = savedTitles.get(ref)
    return title !== undefined && heading === title.toUpperCase().trim() ? title : heading
  }
  for (const section of saved.sections) {
    parentOf.set(section.id, null)
    keep(section)
    for (const child of section.children) {
      parentOf.set(child.id, { id: section.id, title: section.title })
      keep(child)
    }
  }

  const retags: SheetRetag[] = []
  const used = new Set<string>()
  /** The tag a block keeps: its own when it names a known thing or a key not yet taken, else a new key. */
  function claim(value: unknown, knownIds: { has: (id: string) => boolean }, pos: number, attr: Tag): string {
    if (typeof value === 'string' && !used.has(value) && (knownIds.has(value) || isKey(value))) {
      used.add(value)
      return value
    }
    const key = newKey()
    used.add(key)
    retags.push({ pos, attr, value: key })
    return key
  }

  interface Found {
    tag: string | null
    stem: string
    number: number
    pos: number
    options: ReadQuestion['options']
    hasGrid: boolean
    emptyOption: boolean
    imageUrl: string | null
    part: PartRead | null
    group: GroupRead | null
  }
  const found: Found[] = []
  const parts: PartRead[] = []
  const groups: GroupRead[] = []
  let part: PartRead | null = null
  let group: GroupRead | null = null

  let index = 0
  while (index < blocks.length) {
    const { node, pos } = blocks[index]
    if (endsQuestions(node)) break
    if (node.type.name === 'heading') {
      group = null
      if (node.attrs.examPart) {
        const ref = claim(node.attrs.examPart, parentOf, pos, 'examPart')
        part = { ref, title: node.textContent.trim(), parent: parentOf.get(ref) ?? null }
        parts.push(part)
      }
      index++
      continue
    }
    if (node.attrs.examGroup) {
      group = { ref: claim(node.attrs.examGroup, knownGroups, pos, 'examGroup'), instruction: blockText(node).trim(), passage: [], seen: 0, open: true, members: 0 }
      groups.push(group)
      index++
      continue
    }
    const match = questionLine(node)
    if (!match) {
      // Before its first question a passage is the words under its lead (its picture stays on the server, never words
      // of the passage); after them, a line ends it.
      const text = storedText(node).trim()
      if (group && group.seen === 0) {
        if (text && node.type.name !== 'image') group.passage.push(text)
      } else if (text) {
        group = null
      }
      index++
      continue
    }

    const stem = [runText(node, prefixLength(node, match))]
    const options: ReadQuestion['options'] = []
    let hasGrid = false
    let emptyOption = false
    let imageUrl: string | null = null
    let end = index + 1
    while (end < blocks.length) {
      const next = blocks[end].node
      if (endsQuestions(next) || next.type.name === 'heading' || next.type.name === 'pageBreak' ||
        next.attrs.examGroup || next.attrs.examPart || questionLine(next)) break
      if (next.type.name === 'choiceGrid') {
        hasGrid = true
        next.forEach((cell) => {
          const text = runText(cell).trim()
          if (!text) emptyOption = true
          options.push({ label: String(cell.attrs.label), text, correct: Boolean(cell.attrs.examCorrect) })
        })
        end++
        break
      }
      const option = next.type.name === 'paragraph' ? OPTION_LINE.exec(next.textContent) : null
      if (option) {
        const text = runText(next, option[0].length).trim()
        if (!text) emptyOption = true
        options.push({ label: option[1], text, correct: Boolean(next.attrs.examCorrect) })
        end++
        continue
      }
      // A line after "A. … D." lines is no longer the question's.
      if (options.length > 0) break
      if (next.type.name === 'image') {
        imageUrl ??= storedPicture(next.attrs.src)
      } else {
        stem.push(storedText(next))
      }
      end++
    }
    found.push({
      tag: typeof node.attrs.examItem === 'string' ? node.attrs.examItem : null,
      stem: stem.map((line) => line.trimEnd()).filter((line) => line.trim()).join('\n').trim(),
      number: Number(match[1]),
      pos,
      options,
      hasGrid,
      emptyOption,
      imageUrl,
      part,
      group,
    })
    if (group) group.seen++
    index = end
  }

  // Each question line keeps the question it names; a line that lost its tag (Enter at its start, a copy) takes back
  // a saved question no other line holds that says the same words.
  const refs: Array<string | null> = found.map((question) => {
    const tag = question.tag
    if (tag && !used.has(tag) && (known.has(tag) || isKey(tag))) {
      used.add(tag)
      return tag
    }
    return null
  })
  const orphans = saved.questions.filter((question) => !used.has(question.id))
  found.forEach((question, at) => {
    if (refs[at] !== null) return
    const same = orphans.find((orphan) => !used.has(orphan.id) && orphan.questionText.trim() === question.stem)
    const ref = same ? same.id : newKey()
    used.add(ref)
    refs[at] = ref
    retags.push({ pos: question.pos, attr: 'examItem', value: ref })
  })

  const problems: SheetProblem[] = []
  const questions: QuizSheetQuestion[] = []
  const read: ReadQuestion[] = []
  // Which part holds which questions, by their numbers in the saved order.
  const ranges = new Map<string, { from: number; to: number }>()
  for (const [at, question] of found.entries()) {
    const ref = refs[at] as string
    const before = known.get(ref) ?? null
    const problem = !question.stem ? 'chưa có nội dung'
      : question.options.length === 1 ? 'cần ít nhất hai lựa chọn'
        : question.emptyOption ? 'còn lựa chọn để trống'
          : null
    if (problem) problems.push({ number: question.number, message: `Câu ${question.number} ${problem}.`, pos: question.pos })

    // The passage it reads from: the one above it while that passage still takes questions.
    let group: string | undefined
    const passage = question.group
    if (passage?.open) {
      const member = passage.members === 0 || (before ? before.groupId === passage.ref : true)
      if (member) {
        group = passage.ref
        passage.members++
      } else {
        passage.open = false
      }
    }

    read.push({ ref, number: question.number, pos: question.pos, part: question.part?.ref ?? null, options: question.options, saved: before, valid: !problem })
    if (problem && !before) continue
    let entry: QuizSheetQuestion
    if (problem) {
      entry = { id: ref }
    } else {
      const questionType = typeOf(question.options, before)
      const next: SaveTeacherQuestionRequest = {
        questionText: question.stem,
        questionType,
        ...(CHOICE.has(questionType) ? { options: question.options.map(({ text, correct }) => ({ text, correct })) } : {}),
        // Only another picture is sent: the one the quiz has stays, and its link here runs out within the hour.
        ...(question.imageUrl && unsigned(question.imageUrl) !== unsigned(before?.imageUrl) ? { imageUrl: question.imageUrl } : {}),
      }
      entry = before ? (unchanged(before, next) ? { id: ref } : { id: ref, question: next }) : { key: ref, question: next }
    }
    if (group) entry.group = group
    questions.push(entry)
    const number = questions.length
    if (question.part) {
      const range = ranges.get(question.part.ref)
      ranges.set(question.part.ref, { from: range?.from ?? number, to: number })
    }
  }

  // Parts: a sub-part keeps its saved parent.
  const sections: TeacherQuizSectionSpec[] = []
  const sectionRefs: string[] = []
  const partTitles = new Map<string, string>()
  const tops: Array<{ spec: TeacherQuizSectionSpec; ref: string; children: Array<{ spec: TeacherQuizSectionSpec; ref: string }> }> = []
  for (const item of parts) {
    if (!item.title) continue
    partTitles.set(item.ref, item.title)
    const range = ranges.get(item.ref)
    const spec: TeacherQuizSectionSpec = {
      ...(isKey(item.ref) ? {} : { id: item.ref, ...unwritten.get(item.ref) }),
      title: titleOf(item.ref, item.title),
      ...(range ? { fromQuestion: range.from, toQuestion: range.to } : {}),
    }
    if (!item.parent) {
      tops.push({ spec, ref: item.ref, children: [] })
      continue
    }
    const parentId = item.parent.id
    let parent = tops.find((top) => top.ref === parentId)
    if (!parent) {
      parent = { spec: { id: parentId, title: item.parent.title, ...unwritten.get(parentId) }, ref: parentId, children: [] }
      tops.push(parent)
    }
    parent.children.push({ spec, ref: item.ref })
  }
  for (const top of tops) {
    sections.push(top.children.length > 0 ? { ...top.spec, children: top.children.map((child) => child.spec) } : top.spec)
    sectionRefs.push(top.ref)
    for (const child of top.children) sectionRefs.push(child.ref)
  }

  return {
    request: {
      questions,
      groups: groups.filter((item) => item.members > 0).map((item) => ({
        ...(isKey(item.ref) ? { key: item.ref } : { id: item.ref }),
        // A passage without a lead of its own is shown one naming its questions as they are numbered then; the lead the
        // sheet printed for it goes back as none, not as words that keep today's numbers.
        ...(DEFAULT_LEAD.test(item.instruction) && !savedLeads.get(item.ref) ? {} : { instruction: item.instruction }),
        passage: item.passage.join('\n'),
      })),
      sections,
    },
    sectionRefs,
    partTitles,
    questions: read,
    retags,
    problems,
  }
}
