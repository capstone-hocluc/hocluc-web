import { useState } from 'react'
import { ApiError } from '../lib/api'
import { aiSettingsService, type AiUsageProvider } from '../services/aiSettingsService'

export function useModelPrice(
  provider: AiUsageProvider,
  model: string,
  refreshStatus: () => Promise<void>,
  onClose: () => void
) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(input: string, output: string) {
    if (busy) return
    const inputUsdPerMillion = Number(input)
    const outputUsdPerMillion = Number(output)
    if (
      !input.trim() ||
      !output.trim() ||
      !Number.isFinite(inputUsdPerMillion) ||
      !Number.isFinite(outputUsdPerMillion) ||
      inputUsdPerMillion < 0 ||
      outputUsdPerMillion < 0
    ) {
      setError('Nhập cả hai mức giá từ 0 trở lên.')
      return
    }

    setBusy(true)
    setError('')
    try {
      await aiSettingsService.savePrice({ provider, model, inputUsdPerMillion, outputUsdPerMillion })
      await refreshStatus()
      onClose()
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setError('Máy chủ chưa hỗ trợ lưu giá model.')
      } else {
        setError(e instanceof Error ? e.message : 'Không thể lưu giá model.')
      }
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, save }
}
