import { useEffect, useState } from 'react'
import {
  getLiveClassSettings,
  saveLiveClassSettings,
  type LiveClassSettings,
} from '../services/liveClassSettingsService'
import type { LiveClassRules } from '../services/liveBookingService'
import { liveClassFields } from '../components/management/system-settings/liveClassFields'

const EMPTY: LiveClassRules = {
  bookingLeadDays: 0,
  bookingCloseMinutes: 0,
  studentCancelHours: 0,
  maxSeats: 0,
  minBookings: 0,
  bookPrice: 0,
  walkInPrice: 0,
  defaultWeeklyQuota: 0,
  weeklyCap: 1,
  minDurationMinutes: 0,
  maxDurationMinutes: 0,
  openBeforeMinutes: 0,
  absentAfterMinutes: 0,
  makeupDays: 0,
  refundBelowPercent: 0,
  kpiMaxLateMinutes: 0,
  kpiMinTaughtPercent: 0,
  feedbackDays: 0,
  outsiderMultiplier: 1,
}

/** The same limits the backend enforces, so a bad value is caught before the round trip. */
function validate(values: LiveClassRules): string {
  const entries = Object.entries(values) as Array<[keyof LiveClassRules, number]>
  if (entries.some(([, value]) => !Number.isFinite(value) || value < 0)) {
    return 'Không có giá trị âm.'
  }
  // Save is a click handler, so the inputs' own `max` is not enforced: check the ranges here too.
  for (const field of liveClassFields) {
    const value = values[field.key]
    if (value < (field.min ?? 0) || value > field.max) {
      return `${field.label}: ${field.min ?? 0} – ${field.max}.`
    }
  }
  if (values.refundBelowPercent > 100 || values.kpiMinTaughtPercent > 100) {
    return 'Phần trăm không được vượt quá 100.'
  }
  if (values.minDurationMinutes > values.maxDurationMinutes) {
    return 'Thời lượng tối thiểu phải nhỏ hơn hoặc bằng thời lượng tối đa.'
  }
  if (values.weeklyCap < 1) return 'Số buổi tối đa mỗi tuần ít nhất là 1.'
  return ''
}

export function useLiveClassSettings() {
  const [form, setForm] = useState<LiveClassRules>(EMPTY)
  const [saved, setSaved] = useState<LiveClassRules>(EMPTY)
  const [settings, setSettings] = useState<LiveClassSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    getLiveClassSettings()
      .then((data) => {
        if (!active) return
        setSettings(data)
        setForm(data.values)
        setSaved(data.values)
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

  function update(key: keyof LiveClassRules, value: number) {
    setForm((current) => ({ ...current, [key]: value }))
    setMessage('')
  }

  async function save(values: LiveClassRules = form) {
    const invalid = validate(values)
    setBusy(true)
    setError(invalid)
    setMessage('')
    if (invalid) {
      setBusy(false)
      return
    }
    try {
      const data = await saveLiveClassSettings(values)
      setSettings(data)
      setForm(data.values)
      setSaved(data.values)
      setMessage('Đã lưu cấu hình.')
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu cấu hình.')
    } finally {
      setBusy(false)
    }
  }

  return { form, saved, settings, loading, busy, error, message, update, save }
}
