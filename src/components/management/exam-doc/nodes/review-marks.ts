import { Extension } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

/** The questions the check left for the teacher to review, by sheet item id, with why. */
export type ReviewMarks = Record<string, readonly string[]>

interface ReviewState {
  marks: ReviewMarks
  set: DecorationSet
}

/** Set with a transaction meta: the questions to mark (`ReviewMarks`). */
export const reviewMarksKey = new PluginKey<ReviewState>('examReviewMarks')

const FALLBACK_REASON = 'Trợ lý chưa kiểm chắc câu này, thầy cô xem lại trước khi dùng.'

// The sheet's side paddings (exam-doc.css `.exam-doc-sheet`): the marks sit this far out, past the page edge.
const SHEET_PADDING = { left: '2cm', right: '1.5cm' } as const
// The page has a 28px grey gutter around it (DocSheet's `px-7`, the ruler's too): gap and mark stay inside it, so
// nothing scrolls sideways.
const GUTTER_GAP = '2px'
const FLAG_WIDTH = '24px'

/** The attribute that carries the marked question's sheet item id on each mark. */
export const REVIEW_FLAG_ITEM = 'data-review-item'

// A short yellow dash on the grey beside the page, level with the question's first line, one on each side: it takes
// no room on the page, so the question reads as printed. A button: a click opens the check's comment.
function flag(id: string, reasons: readonly string[], side: 'left' | 'right') {
  const element = document.createElement('button')
  element.type = 'button'
  element.setAttribute('contenteditable', 'false')
  element.setAttribute(REVIEW_FLAG_ITEM, id)
  element.dataset.reviewSide = side
  element.setAttribute('aria-label', 'Cần duyệt: xem nhận xét')
  element.className =
    'absolute top-[0.4em] flex h-3.5 cursor-pointer select-none items-center justify-center rounded-sm print:hidden ' +
    'focus-visible:outline-2 focus-visible:outline-warning'
  element.style.width = FLAG_WIDTH
  element.style[side] = `calc(-${SHEET_PADDING[side]} - ${GUTTER_GAP} - ${FLAG_WIDTH})`
  element.title = `Cần duyệt: ${reasons.length > 0 ? reasons.join('\n') : FALLBACK_REASON}`
  const dash = document.createElement('span')
  // Highlighter yellow, bright on the grey in light and dark alike.
  dash.className = 'h-1.5 w-full rounded-full bg-yellow-300 shadow-[0_0_6px_rgb(253_224_71/0.7)]'
  element.append(dash)
  return element
}

function decorate(doc: ProseMirrorNode, marks: ReviewMarks) {
  if (Object.keys(marks).length === 0) return DecorationSet.empty
  const decorations: Decoration[] = []
  doc.forEach((node, pos) => {
    const id = node.attrs.examItem as string | null | undefined
    const reasons = id ? marks[id] : undefined
    if (!id || !reasons) return
    // The question's block anchors the dash.
    decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: 'relative' }, { key: `review-block-${id}` }))
    for (const side of ['left', 'right'] as const) {
      decorations.push(
        Decoration.widget(pos + 1, () => flag(id, reasons, side), {
          side: -1,
          // The reasons are in the key, so a mark whose reasons changed is drawn again with the new ones.
          key: `review-${side}-${id}-${reasons.join('|')}`,
          ignoreSelection: true,
          // The mark is a button of the page around the editor, not text: the editor leaves its events alone.
          stopEvent: () => true,
        })
      )
    }
  })
  return DecorationSet.create(doc, decorations)
}

/**
 * Marks on the sheet the questions the check could not settle: a yellow dash on each side of the page by the question,
 * its reasons on hover and a comment on click. Only decorations: nothing is saved, printed or put into undo.
 */
export const ReviewMarksWidget = Extension.create({
  name: 'examReviewMarks',
  addProseMirrorPlugins() {
    return [
      new Plugin<ReviewState>({
        key: reviewMarksKey,
        state: {
          init: () => ({ marks: {}, set: DecorationSet.empty }),
          apply(tr, value, _old, state) {
            const marks = tr.getMeta(reviewMarksKey) as ReviewMarks | undefined
            if (marks) return { marks, set: decorate(state.doc, marks) }
            if (!tr.docChanged) return value
            return { marks: value.marks, set: decorate(state.doc, value.marks) }
          },
        },
        props: {
          decorations: (state) => reviewMarksKey.getState(state)?.set,
        },
      }),
    ]
  },
})
