import { Extension, type Editor, type JSONContent } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state'
import { END_LINE, QUESTION_LINE, TAIL_HEADING } from './exam-lines'

/**
 * Ties blocks of the free document to the AI draft they came from, so later AI questions can be placed under their
 * own part, a shared passage is written once, and "Xem trong đề" finds a question:
 * - a part heading carries `examPart` (draft part id);
 * - a passage's lead line carries `examGroup` (draft group id);
 * - a question's "Câu n." line carries `examItem` (draft item id);
 * - each block of the answer key after the end line carries `examKey`, so the key can be written again;
 * - each block of a whole exam's cover (how it is taken, its structure) carries `examCover`, for the same reason.
 *
 * The saved document lists in `deliveredItems` every draft item ever written into it: a question the teacher deleted
 * stays listed, so it is not written back; one that arrived while the document was closed is not listed yet.
 *
 * While the document is open the list is not kept on it, because a doc attribute that changes makes ProseMirror draw
 * the whole document again (every formula, option grid and chart). A question counts as written while its "Câu n."
 * line is on the sheet; the plugin's state lists the saved ones and adds each whose line leaves. {@link examDocJSON}
 * writes the whole list into what is saved.
 */
const deliveredKey = new PluginKey<string[] | null>('examDeliveredItems')

export const ExamTags = Extension.create({
  name: 'examTags',
  addProseMirrorPlugins() {
    return [
      new Plugin<string[] | null>({
        key: deliveredKey,
        state: {
          init: (_, state) => listedItems(state.doc),
          apply: (tr, listed) => {
            // A new exam replaced the one on the sheet: none of the new draft's items has been written yet.
            if (tr.getMeta(deliveredKey) === 'reset') return []
            // The page sets the list once, for a document saved before items were tracked.
            if (tr.doc.attrs.deliveredItems !== tr.before.attrs.deliveredItems) listed = joined(listed, listedItems(tr.doc))
            if (!listed || !tr.docChanged) return listed
            const known = new Set(listed)
            const shown = taggedItems(tr.doc)
            const left = [...taggedItems(tr.before)].filter((id) => !shown.has(id) && !known.has(id))
            return left.length > 0 ? [...listed, ...left] : listed
          },
        },
      }),
    ]
  },
  addGlobalAttributes() {
    // A tag names one block: a line split from it (Enter) does not take it, or one question would be named twice.
    const tag = (name: string, attribute: string) => ({
      default: null,
      keepOnSplit: false,
      parseHTML: (element: HTMLElement) => element.getAttribute(attribute),
      renderHTML: (attributes: Record<string, unknown>) =>
        attributes[name] ? { [attribute]: String(attributes[name]) } : {},
    })
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          examPart: tag('examPart', 'data-exam-part'),
          examGroup: tag('examGroup', 'data-exam-group'),
          examItem: tag('examItem', 'data-exam-item'),
        },
      },
      {
        // The answer key written after the end line: 'table' (BẢNG ĐÁP ÁN) or 'guide' (HƯỚNG DẪN GIẢI).
        types: ['paragraph', 'heading', 'table', 'pageBreak'],
        attributes: { examKey: tag('examKey', 'data-exam-key') },
      },
      {
        // An option of a quiz question the author marked right (a lettered option, or an "A. …" line).
        types: ['choiceCell', 'paragraph'],
        attributes: {
          examCorrect: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element: HTMLElement) => (element.getAttribute('data-exam-correct') === 'true' ? true : null),
            renderHTML: (attributes: Record<string, unknown>) => (attributes.examCorrect ? { 'data-exam-correct': 'true' } : {}),
          },
        },
      },
      {
        // The cover above a whole exam's first part: the table of how it is taken, then its structure.
        types: ['paragraph', 'table'],
        attributes: { examCover: tag('examCover', 'data-exam-cover') },
      },
      {
        types: ['doc'],
        attributes: {
          // Never rendered: it only travels in the saved JSON.
          deliveredItems: { default: null, rendered: false },
          // The assistant's changes to the exam's order already made on this sheet, so a replayed one is not made twice.
          appliedEdits: { default: null, rendered: false },
        },
      },
    ]
  },
})

/** The list a document was saved with; null for one saved before items were tracked. */
function listedItems(doc: ProseMirrorNode): string[] | null {
  const value = doc.attrs.deliveredItems as unknown
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : null
}

function joined(listed: string[] | null, more: string[] | null): string[] | null {
  if (!listed || !more) return listed ?? more
  const known = new Set(listed)
  return [...listed, ...more.filter((id) => !known.has(id))]
}

/** The draft items whose "Câu n." line is in the document. */
function taggedItems(doc: ProseMirrorNode): Set<string> {
  const ids = new Set<string>()
  doc.forEach((node) => {
    const id = node.attrs.examItem as unknown
    if (typeof id === 'string' && id) ids.add(id)
  })
  return ids
}

/** The draft items already written into the document; null for a document saved before items were tracked. */
export function deliveredItems(state: EditorState): Set<string> | null {
  const listed = deliveredKey.getState(state)
  if (!listed) return null
  const ids = new Set(listed)
  for (const id of taggedItems(state.doc)) ids.add(id)
  return ids
}

/** The document as it is saved (and exported as JSON), listing every draft item written into it. */
export function examDocJSON(editor: Editor): JSONContent {
  const json = editor.getJSON()
  const ids = deliveredItems(editor.state)
  return ids ? { ...json, attrs: { ...json.attrs, deliveredItems: [...ids] } } : json
}

/** Starts the exam's body: a tagged block, a section or part heading, or a question the teacher typed. */
export function startsBody(node: ProseMirrorNode) {
  const { attrs } = node
  if (attrs.examPart || attrs.examGroup || attrs.examItem) return true
  if (node.type.name === 'heading') return Number(attrs.level ?? 2) >= 2
  return node.type.name === 'paragraph' && QUESTION_LINE.test(node.textContent)
}

/**
 * Takes the exam off the sheet for a new one the AI writes: its parts, passages and questions (the AI's and the
 * teacher's), the cover of a whole exam and the answer key. The title and time line above them and the end line stay, and no draft item counts as
 * written any more. Not an edit: Ctrl+Z does not bring the old exam back (stopping the new run does).
 */
export function clearExam(editor: Editor) {
  const blocks: Array<{ node: ProseMirrorNode; pos: number }> = []
  editor.state.doc.forEach((node, pos) => blocks.push({ node, pos }))
  const start = blocks.findIndex(({ node }) => startsBody(node))
  const end = blocks.findIndex(({ node }, index) => index >= Math.max(start, 0) && endsQuestions(node))
  const ranges: Array<{ from: number; to: number }> = []
  blocks.forEach(({ node, pos }, index) => {
    const body = start >= 0 && index >= start && (end === -1 || index < end)
    if (body || node.attrs.examKey || node.attrs.examCover) ranges.push({ from: pos, to: pos + node.nodeSize })
  })
  const tr = editor.state.tr
  if (ranges.length === blocks.length) {
    tr.replaceWith(0, tr.doc.content.size, editor.schema.nodes.paragraph.create())
  } else {
    for (const range of [...ranges].reverse()) tr.delete(range.from, range.to)
  }
  editor.view.dispatch(tr.setDocAttribute('deliveredItems', []).setMeta(deliveredKey, 'reset').setMeta('addToHistory', false))
}

/** The first block after the questions: the "--- HẾT ---" line, or an answer key / marking scheme heading. */
function endsQuestions(node: ProseMirrorNode) {
  const text = node.textContent.trim()
  if (node.type.name === 'heading') return END_LINE.test(text) || TAIL_HEADING.test(text)
  return node.type.name === 'paragraph' && END_LINE.test(text)
}

/** Where a question goes among those of its part already written: before the first that comes `later` in the draft. */
export interface DraftOrder {
  later: (itemId: string) => boolean
  /** The question's own passage, already on the sheet or not: it is not split from it. */
  group: string | null
}

/**
 * Where a new draft question of `partId` goes: after the last block of its part (before the next heading at the same
 * or a higher level, or the next part), and never after the end of the questions. A part the document has no heading
 * for gets its questions just before that end. With `order`, a question that comes before others of its part already
 * written (one written again after a failed try lands late) goes before them, and before the passage the first of
 * them opens.
 */
export function questionInsertPos(doc: ProseMirrorNode, partId: string, order?: DraftOrder): number {
  const blocks: Array<{ node: ProseMirrorNode; pos: number }> = []
  doc.forEach((node, pos) => blocks.push({ node, pos }))
  const end = blocks.findIndex(({ node }) => endsQuestions(node))
  const stop = end === -1 ? blocks.length : end
  const at = (index: number) => (index < blocks.length ? blocks[index].pos : doc.content.size)
  const part = blocks.findIndex(({ node }) => node.attrs.examPart === partId)
  if (part === -1 || part >= stop) return at(stop)
  const level = Number(blocks[part].node.attrs.level ?? 2)
  let partEnd = stop
  for (let index = part + 1; index < stop; index++) {
    const { node } = blocks[index]
    if (node.type.name === 'heading' && (Number(node.attrs.level ?? 2) <= level || node.attrs.examPart)) {
      partEnd = index
      break
    }
  }
  if (!order) return at(partEnd)
  for (let index = part + 1; index < partEnd; index++) {
    const item = blocks[index].node.attrs.examItem as unknown
    if (typeof item !== 'string' || !order.later(item)) continue
    // The nearest tagged block above: the lead of a passage this question opens, or the question before it.
    let lead = index - 1
    while (lead > part && !blocks[lead].node.attrs.examGroup && !blocks[lead].node.attrs.examItem) lead--
    const opens = lead > part && blocks[lead].node.attrs.examGroup && blocks[lead].node.attrs.examGroup !== order.group
    return at(opens ? lead : index)
  }
  return at(partEnd)
}

/**
 * Where the heading of a part the document lacks goes, keeping the parts in paper order (`partOrder`): before the
 * first later part the document has - before that part's section heading too, unless the new part shares that
 * section (`parentText`) - or else just before the end of the questions. `parentShown` tells whether the document
 * already has the new part's section heading.
 */
export function partHeadingPlace(
  doc: ProseMirrorNode,
  partId: string,
  partOrder: readonly string[],
  parentText: string | null
): { pos: number; parentShown: boolean } {
  const blocks: Array<{ node: ProseMirrorNode; pos: number }> = []
  doc.forEach((node, pos) => blocks.push({ node, pos }))
  const end = blocks.findIndex(({ node }) => endsQuestions(node))
  const stop = end === -1 ? blocks.length : end
  const isSection = (node: ProseMirrorNode, text: string | null) =>
    text !== null && node.type.name === 'heading' && !node.attrs.examPart && node.textContent.trim() === text
  const parentShown = blocks.slice(0, stop).some(({ node }) => isSection(node, parentText))
  const later = new Set(partOrder.slice(partOrder.indexOf(partId) + 1))
  let index = blocks.findIndex(({ node }, at) => at < stop && later.has(String(node.attrs.examPart ?? '')))
  if (index === -1) index = stop
  else {
    const before = blocks[index - 1]?.node
    const ownSection = before && isSection(before, parentText)
    if (before && !ownSection && before.type.name === 'heading' && !before.attrs.examPart && Number(before.attrs.level) === 2) {
      index--
    }
  }
  return { pos: index < blocks.length ? blocks[index].pos : doc.content.size, parentShown }
}

/** Position of the top-level block tagged with `attr` = `value`, or null. */
export function findTagged(doc: ProseMirrorNode, attr: 'examPart' | 'examGroup' | 'examItem', value: string): number | null {
  let found: number | null = null
  doc.forEach((node, offset) => {
    if (found === null && node.attrs[attr] === value) found = offset
  })
  return found
}
