import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import { getQuizLabels } from '../../../services/quizLabelService'
import { summarizeAreas, type AreaSummary } from './question-area'

export type PlacementAreaCheck =
  | { status: 'loading' }
  /** {@code summary} is null when the server reports no areas for the quiz (it is not a placement exam there yet). */
  | { status: 'ready'; summary: AreaSummary | null }
  | { status: 'error'; message: string }

/**
 * The areas of a placement exam's questions as stored right now, read when publishing starts: the label view the
 * editor holds may be older than the AI's last pick or a colleague's. {@code beforeRead} saves what the editor still
 * holds first; false when that failed.
 */
export function usePlacementAreaCheck(quizId: string, beforeRead?: () => Promise<boolean>): PlacementAreaCheck {
  const [check, setCheck] = useState<PlacementAreaCheck>({ status: 'loading' })
  useEffect(() => {
    let cancelled = false
    const settle = (next: PlacementAreaCheck) => { if (!cancelled) setCheck(next) }
    void (async () => {
      try {
        if (beforeRead && !(await beforeRead())) {
          settle({ status: 'error', message: 'Chưa lưu được đề nên chưa đọc được lĩnh vực của các câu.' })
          return
        }
        const labels = await getQuizLabels(quizId)
        settle({ status: 'ready', summary: labels.areas ? summarizeAreas(labels.areas) : null })
      } catch (failure) {
        settle({ status: 'error', message: getErrorMessage(failure) })
      }
    })()
    return () => { cancelled = true }
    // read once, when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizId])
  return check
}
