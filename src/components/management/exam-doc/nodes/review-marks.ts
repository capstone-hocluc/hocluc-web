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

function badge(reasons: readonly string[]) {
  const element = document.createElement('span')
  element.setAttribute('contenteditable', 'false')
  element.setAttribute('data-review-badge', '')
  element.className =
    'mr-1.5 inline-block cursor-help select-none rounded-full bg-badge-warning-background px-2 py-px align-[0.1em] font-sans text-[0.72em] font-semibold text-badge-warning-text print:hidden before:content-[attr(data-label)]'
  // Drawn, not text: the line's text stays the question's own, as the sheet and its readers see it.
  element.dataset.label = 'Cần duyệt'
  element.title = reasons.length > 0 ? reasons.join('\n') : FALLBACK_REASON
  return element
}

function decorate(doc: ProseMirrorNode, marks: ReviewMarks) {
  if (Object.keys(marks).length === 0) return DecorationSet.empty
  const decorations: Decoration[] = []
  doc.forEach((node, pos) => {
    const id = node.attrs.examItem as string | null | undefined
    const reasons = id ? marks[id] : undefined
    if (!id || !reasons) return
    decorations.push(Decoration.widget(pos + 1, () => badge(reasons), { side: -1, key: `review-${id}`, ignoreSelection: true }))
  })
  return DecorationSet.create(doc, decorations)
}

/**
 * Marks on the sheet the questions the check could not settle: a small "Cần duyệt" tag before the question, its
 * reasons on hover. Only decorations: nothing is saved, printed or put into undo.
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
