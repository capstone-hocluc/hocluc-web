import { useEffect, useMemo, useRef } from 'react'
import type { Editor } from '@tiptap/react'
import { REVIEW_FLAG_ITEM, reviewMarksKey, type ReviewMarks } from '../exam-doc/nodes/review-marks'
import type { ExamPaperQuestion } from './exam-format'

/**
 * Tells the sheet which written questions the check left for review, so it marks them where they are printed; a click
 * on a mark gives `onOpen` the question and the mark.
 */
export function useSheetReviewMarks(
  editor: Editor | null,
  questions: readonly ExamPaperQuestion[],
  onOpen: (id: string, mark: HTMLElement) => void
) {
  const marks = useMemo(() => {
    const out: Record<string, readonly string[]> = {}
    for (const question of questions) {
      if (question.needsReview) out[question.id] = question.warnings?.length ? question.warnings : question.reasons
    }
    return out satisfies ReviewMarks
  }, [questions])
  const key = JSON.stringify(marks)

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
      // The comment opens by the mark on the right of the page, beside the question rather than over it.
      const right = [...root.querySelectorAll<HTMLElement>(`[${REVIEW_FLAG_ITEM}]`)].find(
        (each) => each.getAttribute(REVIEW_FLAG_ITEM) === id && each.dataset.reviewSide === 'right'
      )
      open.current(id, right ?? mark)
    }
    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [editor])
}
