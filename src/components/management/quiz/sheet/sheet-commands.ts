import type { Editor, JSONContent } from '@tiptap/react'
import { TextSelection, type Transaction } from '@tiptap/pm/state'
import { scrollToPos } from '../../exam-doc/doc-outline'
import { findTagged, questionInsertPos } from '../../exam-doc/exam-tags'
import { END_LINE, QUESTION_LINE } from '../../exam-doc/exam-lines'
import { renumber } from '../../exam-doc/sheet-edits'
import { newQuestionBlocks } from './quiz-sheet-doc'
import { newKey } from './read-quiz-sheet'

/** Where the questions end: the end line, or the end of a sheet that has none. */
function endOfQuestions(editor: Editor) {
  let at = editor.state.doc.content.size
  editor.state.doc.forEach((node, pos) => {
    if (at === editor.state.doc.content.size && node.type.name === 'paragraph' && END_LINE.test(node.textContent.trim())) at = pos
  })
  return at
}

/** How many questions stand before `pos`. */
function questionsBefore(editor: Editor, pos: number) {
  let count = 0
  editor.state.doc.forEach((node, offset) => {
    if (offset < pos && node.type.name === 'paragraph' && QUESTION_LINE.test(node.textContent)) count++
  })
  return count
}

/** Puts `blocks` at `pos`, numbers the questions again and leaves the caret at the end of the first line written. */
function insertBlocks(editor: Editor, pos: number, blocks: JSONContent[]) {
  const nodes = blocks.map((block) => editor.schema.nodeFromJSON(block))
  const tr = editor.state.tr.insert(pos, nodes)
  renumber(tr)
  const first = tr.doc.nodeAt(pos)
  if (first) tr.setSelection(TextSelection.create(tr.doc, pos + first.nodeSize - 1))
  place(editor, tr)
}

/**
 * Applies `tr` with the editor focused first: run from a menu, the page's selection is still in the menu, and an editor
 * without focus keeps its caret in the model only, so typing would land where the caret was before.
 */
function place(editor: Editor, tr: Transaction) {
  editor.view.focus()
  editor.view.dispatch(tr.scrollIntoView())
}

/** A new question at the end of the part `partId` (or of the questions), with four options to fill in. */
export function addQuestionOnSheet(editor: Editor, partId: string | null) {
  const pos = partId && findTagged(editor.state.doc, 'examPart', partId) !== null
    ? questionInsertPos(editor.state.doc, partId)
    : endOfQuestions(editor)
  insertBlocks(editor, pos, newQuestionBlocks(questionsBefore(editor, pos) + 1))
}

/** A new part of the exam: its heading, and a first question under it, before the end line. */
export function addPartOnSheet(editor: Editor) {
  const pos = endOfQuestions(editor)
  let parts = 0
  editor.state.doc.forEach((node) => {
    if (node.attrs.examPart) parts++
  })
  insertBlocks(editor, pos, [
    { type: 'heading', attrs: { level: 2, textAlign: 'left', examPart: newKey() }, content: [{ type: 'text', text: `PHẦN ${parts + 1}: ` }] },
    ...newQuestionBlocks(questionsBefore(editor, pos) + 1),
  ])
}

/** A passage several questions read from, after the block at the caret: its lead, a line for its words, a question. */
export function addPassageOnSheet(editor: Editor) {
  const { $from } = editor.state.selection
  const after = $from.depth > 0 ? $from.after(1) : endOfQuestions(editor)
  const pos = Math.min(after, endOfQuestions(editor))
  const lead: JSONContent = {
    type: 'paragraph',
    attrs: { examGroup: newKey() },
    content: [{ type: 'text', text: 'Dựa vào thông tin dưới đây để trả lời các câu hỏi sau', marks: [{ type: 'bold' }, { type: 'italic' }] }],
  }
  const nodes = [lead, { type: 'paragraph', content: [{ type: 'text', text: 'Viết đoạn văn ở đây.' }] }, ...newQuestionBlocks(questionsBefore(editor, pos) + 1)]
    .map((block) => editor.schema.nodeFromJSON(block))
  const tr = editor.state.tr.insert(pos, nodes)
  renumber(tr)
  // The caret goes to the passage's line, its placeholder words selected so typing replaces them.
  const line = pos + nodes[0].nodeSize
  tr.setSelection(TextSelection.create(tr.doc, line + 1, line + nodes[1].nodeSize - 1))
  place(editor, tr)
}

/** Brings the question or part `id` into view, with the caret on it. */
export function showOnSheet(editor: Editor, id: string) {
  const at = findTagged(editor.state.doc, 'examItem', id) ?? findTagged(editor.state.doc, 'examPart', id)
  if (at !== null) scrollToPos(editor, at)
}
