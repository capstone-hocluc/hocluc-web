import { useEffect, useMemo } from 'react'
import type { Editor } from '@tiptap/react'
import { reviewMarksKey, type ReviewMarks } from '../exam-doc/nodes/review-marks'
import type { ExamPaperQuestion } from './exam-format'

/** Tells the sheet which written questions the check left for review, so it marks them where they are printed. */
export function useSheetReviewMarks(editor: Editor | null, questions: readonly ExamPaperQuestion[]) {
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
}
