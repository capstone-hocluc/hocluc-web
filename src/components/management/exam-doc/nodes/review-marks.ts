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

// A short yellow dash in the left margin, level with the question's first line: it takes no room in the text, so the
// line reads as printed; the reasons show on hover.
function flag(reasons: readonly string[]) {
  const element = document.createElement('span')
  element.setAttribute('contenteditable', 'false')
  element.setAttribute('data-review-flag', '')
  element.setAttribute('role', 'img')
  element.setAttribute('aria-label', 'Cần duyệt')
  element.className =
    'absolute -left-5 top-[0.62em] h-1 w-3 cursor-help select-none rounded-full bg-warning-dark print:hidden'
  element.title = `Cần duyệt: ${reasons.length > 0 ? reasons.join('\n') : FALLBACK_REASON}`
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
    decorations.push(Decoration.widget(pos + 1, () => flag(reasons), { side: -1, key: `review-${id}`, ignoreSelection: true }))
  })
  return DecorationSet.create(doc, decorations)
}

/**
 * Marks on the sheet the questions the check could not settle: a yellow dash beside the question, its reasons on
 * hover. Only decorations: nothing is saved, printed or put into undo.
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
