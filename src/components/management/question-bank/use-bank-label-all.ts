import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import {
  getBankLabelling,
  labelUnlabelledBankQuestions,
} from '../../../services/questionBankService'

const POLL_MS = 5_000

/**
 * Jev labelling every question without a label: asked after a confirmation, then followed until the run ends, when
 * `onFinished` refreshes the lists. A run already going when the page opens is followed too.
 */
export function useBankLabelAll(onFinished: () => void) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [blocker, setBlocker] = useState<string | null>(null)
  const finished = useRef(onFinished)
  useEffect(() => {
    finished.current = onFinished
  })

  useEffect(() => {
    getBankLabelling()
      .then((labelling) => {
        setRunning(labelling.running)
        setBlocker(labelling.ready ? null : labelling.reason)
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      getBankLabelling()
        .then((labelling) => {
          if (labelling.running) return
          setRunning(false)
          setMessage('Trợ lý phân loại đã thêm nhãn xong.')
          finished.current()
        })
        .catch(() => undefined)
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [running])

  // When Jev cannot label (no active Master Data, say) the reason is shown at once, without asking to spend tokens.
  const ask = useCallback(() => {
    setError(blocker ?? '')
    setAsking(!blocker)
  }, [blocker])

  const cancel = useCallback(() => {
    if (!busy) setAsking(false)
  }, [busy])

  async function confirm(subject?: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const run = await labelUnlabelledBankQuestions(subject)
      const parts = [
        run.questions > 0 && `${run.questions} câu`,
        run.papers > 0 && `${run.papers} đề đã nạp`,
      ].filter(Boolean)
      setMessage(`Trợ lý phân loại đang thêm nhãn ${parts.join(' và ')}.`)
      setRunning(run.questions > 0)
      if (run.questions === 0) finished.current()
      setAsking(false)
    } catch (reason) {
      setAsking(false)
      setError(getErrorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return { asking, busy, running, message, error, ask, cancel, confirm }
}
