import { useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import { cancelQuizLabelling, runQuizLabelling } from '../../../services/quizLabelService'
import type { QuizLabelResource } from './useQuizLabels'

/**
 * The quiz's skill labelling job: starting it, stopping it, and what to say about it. The menu holds the action and
 * the status bar the words, so both read this one state.
 */
export function useQuizLabelRun(quizId: string, resource: QuizLabelResource) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const status = resource.data?.status
  const active = status === 'PENDING' || status === 'RUNNING'
  const message = status === 'PENDING' ? 'Đang chờ gắn kỹ năng' :
    status === 'RUNNING' ? 'Đang gắn kỹ năng' :
      status === 'FAILED' ? 'Gắn kỹ năng thất bại' :
        status === 'CANCELLED' ? 'Đã dừng gắn kỹ năng' :
          status ? 'Đã gắn kỹ năng' : null

  async function act() {
    setBusy(true)
    setError('')
    try {
      if (active) await cancelQuizLabelling(quizId)
      else await runQuizLabelling(quizId)
      resource.reload()
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const ready = resource.status === 'ready'
  return {
    /** The labels could not be read: the action reads them again instead. */
    label: resource.status === 'loading' || ready ? (active ? 'Dừng gắn kỹ năng' : 'Gắn kỹ năng') : 'Tải lại nhãn kỹ năng',
    disabled: busy || resource.status === 'loading',
    run: ready ? () => void act() : resource.reload,
    message: message && active && resource.data?.progress ? `${message} ${resource.data.progress}` : message,
    error,
  }
}

export type QuizLabelRun = ReturnType<typeof useQuizLabelRun>
