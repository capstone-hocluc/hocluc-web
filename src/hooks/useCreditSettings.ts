import { useEffect, useState } from 'react'
import {
  creditSettingsService,
  serviceValues,
  type CreditServiceValues,
  type CreditSettings,
} from '../services/creditSettingsService'
const empty: CreditServiceValues = {
  mentorQuestionPrice: 0,
  defaultHoldTtlSeconds: 0,
  holdSweepMs: 300000,
  holdSweepBatch: 200,
  mentorReplyWindowSeconds: 0,
  aiSolvePrice: 0,
  maxImageBytes: 1,
  aiSolveHoldTtlSeconds: 0,
}
/** The service prices and time limits on "Giá và Star"; the streak rules live on the streak tab. */
export function useCreditSettings() {
  const [saved, setSaved] = useState(empty)
  const [settings, setSettings] = useState<CreditSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  function apply(data: CreditSettings) {
    setSettings(data)
    setSaved(serviceValues(data.values))
  }
  useEffect(() => {
    let active = true
    creditSettingsService
      .get()
      .then((data) => {
        if (active) apply(data)
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Không thể tải cấu hình.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])
  async function save(values: CreditServiceValues) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      apply(await creditSettingsService.save(values))
      setMessage('Đã lưu cấu hình.')
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu cấu hình.')
    } finally {
      setBusy(false)
    }
  }
  return { saved, settings, loading, busy, error, message, save }
}
