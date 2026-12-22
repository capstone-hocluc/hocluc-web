import { useEffect, useRef } from 'react'
import type { Editor } from '@tiptap/react'
import { REVIEW_FLAG_ITEM, reviewMarksKey, type ReviewMarks } from '../exam-doc/nodes/review-marks'
import type { ExamPaperQuestion } from './exam-format'

/** Where a question's mark is now: the sheet draws its marks again as it changes, so no one element stands for it. */
export interface ReviewMarkAnchor {
  getBoundingClientRect: () => DOMRect
  /** The sheet, whose scrolling and resizing move the mark. */
  contextElement: HTMLElement
}

/** The mark on the right of the page, so the comment opens beside the question rather than over it. */
function anchorOf(root: HTMLElement, id: string, clicked: HTMLElement): ReviewMarkAnchor {
  let box = clicked.getBoundingClientRect()
  return {
    contextElement: root,
    getBoundingClientRect: () => {
      const mark = [...root.querySelectorAll<HTMLElement>(`[${REVIEW_FLAG_ITEM}]`)].find(
        (each) => each.getAttribute(REVIEW_FLAG_ITEM) === id && each.dataset.reviewSide === 'right'
      )
      if (mark) box = mark.getBoundingClientRect()
      return box
    },
  }
}

/**
 * Tells the sheet which written questions the check left for review, so it marks them where they are printed; a click
 * on a mark gives `onOpen` the question and the mark. A mark says when its question's fix waits (`waitingIds`).
 */
export function useSheetReviewMarks(
  editor: Editor | null,
  questions: readonly ExamPaperQuestion[],
  waitingIds: readonly string[],
  onOpen: (id: string, mark: ReviewMarkAnchor) => void
) {
  const marks: Record<string, readonly string[]> = {}
  for (const question of questions) {
    if (!question.needsReview) continue
    const reasons = question.warnings?.length ? question.warnings : question.reasons
    marks[question.id] = waitingIds.includes(question.id) ? ['Chờ AI sửa', ...reasons] : reasons
  }
  const key = JSON.stringify(marks satisfies ReviewMarks)

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.view.dispatch(editor.state.tr.setMeta(reviewMarksKey, JSON.parse(key) as ReviewMarks).setMeta('addToHistory', false))
  }, [editor, key])

  const open = useRef(onOpen)
  useEffect(() => {
    open.current = onOpen
  })
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const root = editor.view.dom
    const onClick = (event: MouseEvent) => {
      const mark = event.target instanceof Element ? event.target.closest<HTMLElement>(`[${REVIEW_FLAG_ITEM}]`) : null
      const id = mark?.getAttribute(REVIEW_FLAG_ITEM)
      if (!mark || !id) return
      event.preventDefault()
      open.current(id, anchorOf(root, id, mark))
    }
    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [editor])
}
