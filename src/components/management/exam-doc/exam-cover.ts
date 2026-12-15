import type { Editor, JSONContent } from '@tiptap/react'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { ExamPaper } from '../ai-assistant/exam-format'
import { END_LINE } from './exam-lines'
import { startsBody } from './exam-tags'

/** The sheet's content width is 661px: the label and value columns of the two tables. */
const INFO_WIDTHS = [190, 471]
const STRUCTURE_WIDTHS = [521, 140]
/** The time line a first document carries under its title; the cover says the same, so it takes its place. */
const TIME_LINE = /^Thời gian làm bài: \d+ phút$/u

type Mark = 'bold' | 'italic'

const text = (value: string, marks: Mark[] = []): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {}),
})

function cell(value: string, width: number, { marks = [], align, header = false }: { marks?: Mark[]; align?: 'center'; header?: boolean } = {}): JSONContent {
  return {
    type: header ? 'tableHeader' : 'tableCell',
    attrs: { colwidth: [width] },
    content: [{ type: 'paragraph', ...(align ? { attrs: { textAlign: align } } : {}), ...(value ? { content: [text(value, marks)] } : {}) }],
  }
}

const table = (rows: JSONContent[][]): JSONContent => ({
  type: 'table',
  attrs: { examCover: 'cover' },
  content: rows.map((content) => ({ type: 'tableRow', content })),
})

/** One row of "Cấu trúc bài thi": a section (bold, no count of its own) or a part with its questions. */
interface StructureRow {
  label: string
  count: number | null
  section: boolean
}

/** The parts that hold questions, in paper order, each section named once above its parts. */
export function structureRows(paper: ExamPaper): StructureRow[] {
  const rows: StructureRow[] = []
  let parent: string | null = null
  for (const part of paper.parts) {
    const count = paper.questions.filter((question) => question.partId === part.id).length
    if (count === 0) continue
    if (part.parentTitle === null) {
      rows.push({ label: part.title, count, section: true })
    } else {
      if (part.parentTitle !== parent) rows.push({ label: part.parentTitle, count: null, section: true })
      rows.push({ label: part.code ? `${part.code}. ${part.title}` : part.title, count, section: false })
    }
    parent = part.parentTitle
  }
  return rows
}

/**
 * The cover of a whole exam, each block tagged `examCover`: the table of how the exam is taken (time, number of
 * questions, kind of question, how to answer), then "CẤU TRÚC BÀI THI" with the questions of each part. The counts are
 * the questions the exam holds, so the cover never promises more than is under it.
 */
export function coverBlocks(paper: ExamPaper): JSONContent[] {
  const info: [string, string][] = [
    ...(paper.durationMinutes ? [['Thời gian làm bài:', `${paper.durationMinutes} phút (không kể thời gian phát đề)`] as [string, string]] : []),
    ['Tổng số câu hỏi:', `${paper.questions.length} câu`],
    ['Dạng câu hỏi:', 'Trắc nghiệm 4 lựa chọn (Chỉ có duy nhất 1 phương án đúng)'],
    ['Cách làm bài:', 'Làm bài trên phiếu trả lời trắc nghiệm'],
  ]
  const [labelWidth, valueWidth] = INFO_WIDTHS
  const [nameWidth, countWidth] = STRUCTURE_WIDTHS
  return [
    table(info.map(([label, value]) => [cell(label, labelWidth, { marks: ['bold'] }), cell(value, valueWidth)])),
    { type: 'paragraph', attrs: { textAlign: 'center', examCover: 'cover' }, content: [text('CẤU TRÚC BÀI THI', ['bold'])] },
    table([
      [cell('Nội dung', nameWidth, { marks: ['bold'], align: 'center', header: true }), cell('Số câu', countWidth, { marks: ['bold'], align: 'center', header: true })],
      ...structureRows(paper).map((row) => [
        cell(row.label, nameWidth, { marks: [row.section ? 'bold' : 'italic'] }),
        cell(row.count === null ? '' : String(row.count), countWidth, { align: 'center' }),
      ]),
    ]),
  ]
}

const isEndLine = (node: ProseMirrorNode) => node.type.name === 'paragraph' && END_LINE.test(node.textContent.trim())

/**
 * Writes the cover above the exam's first part. `write` (a compose run put questions on the sheet): a whole exam gets
 * its cover, counting the questions written so far, and a cover the sheet already has follows the questions added to
 * its exam; a set of questions gets none. `refresh` (the exam there is was changed): only a cover the sheet still has
 * is written again, and only when its counts no longer hold. Not an edit: the caret stays and Ctrl+Z does not undo it. Returns whether the
 * document changed.
 */
export function replaceCover(editor: Editor, paper: ExamPaper, mode: 'write' | 'refresh'): boolean {
  const { state } = editor
  const old: Array<{ from: number; to: number; json: unknown }> = []
  state.doc.forEach((node, pos) => {
    if (node.attrs.examCover) old.push({ from: pos, to: pos + node.nodeSize, json: node.toJSON() })
  })
  const wanted = old.length > 0 || (mode === 'write' && paper.whole === true && paper.questions.length > 0)
  const nodes = (wanted ? coverBlocks(paper) : []).map((block) => editor.schema.nodeFromJSON(block))
  const json = (index: number) => JSON.stringify(nodes[index]?.toJSON())
  const same = old.length === nodes.length && nodes.every((_, index) => json(index) === JSON.stringify(old[index].json))
  if (same) return false
  // A changed exam only needs new counts: while the structure table still says them, the teacher's own words in the
  // rest of the cover stay.
  if (old.length > 0 && nodes.length > 0 && JSON.stringify(old.at(-1)?.json) === json(nodes.length - 1)) return false

  const tr = state.tr
  for (const range of [...old].reverse()) tr.delete(range.from, range.to)
  if (nodes.length > 0) {
    let at: number | null = null
    let timeLine: { from: number; to: number } | null = null
    tr.doc.forEach((node, pos) => {
      if (at !== null) return
      if (startsBody(node) || isEndLine(node)) at = pos
      else if (node.type.name === 'paragraph' && TIME_LINE.test(node.textContent.trim())) timeLine = { from: pos, to: pos + node.nodeSize }
    })
    tr.insert(at ?? tr.doc.content.size, nodes)
    // The time line stands before the cover, so taking it off does not move what was just written.
    const line = timeLine as { from: number; to: number } | null
    if (line) tr.delete(line.from, line.to)
  }
  editor.view.dispatch(tr.setMeta('addToHistory', false))
  return true
}
