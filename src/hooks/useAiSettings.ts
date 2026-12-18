import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../lib/api'
import {
  aiSettingsService,
  type AiConnectionResult,
  type AiModelOption,
  type AiProvider,
  type AiProviderStatus,
  type AiSettings,
  type AiSettingsForm,
} from '../services/aiSettingsService'

function makeForm(provider: AiProvider, settings?: AiSettings): AiSettingsForm {
  return {
    provider,
    name: settings?.name ?? '',
    model: settings?.model ?? '',
    reviewModel: settings?.reviewModel ?? '',
    secondReviewModel: settings?.secondReviewModel ?? '',
    photoPreviewModel: settings?.photoPreviewModel ?? '',
    baseUrl: settings?.baseUrl ?? '',
    region: settings?.region ?? '',
    accountId: settings?.accountId ?? '',
    organization: settings?.organization ?? '',
    project: settings?.project ?? '',
    vision: settings?.vision ?? false,
    apiKey: '',
    accessKeyId: '',
    secretAccessKey: '',
    sessionToken: '',
  }
}

/** The part of a new OpenAI-compatible provider's key that tells it from the others. */
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}

const TYPE_MODEL_HINT =
  'Bạn vẫn có thể tự nhập tên model, kèm tiền tố nếu router yêu cầu (ví dụ nhà-cung-cấp/tên-model).'

/** A 404 is this server lacking the status page, which the admin should read as such. */
function statusErrorText(e: unknown) {
  return e instanceof ApiError && e.status === 404
    ? 'Máy chủ chưa hỗ trợ xem trạng thái và lượt dùng của nhà cung cấp.'
    : errorText(e, 'Không tải được trạng thái nhà cung cấp.')
}

function errorText(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback
}

/**
 * The system AI: one provider is in use at a time. The list opens one provider's details at a time; saving a
 * provider also puts it in use, and turning the one in use off stops the system AI. OpenAI-compatible
 * providers are added and deleted by the admin, each with its own address, key and models.
 */
export function useAiSettings() {
  const [form, setForm] = useState(() => makeForm('anthropic'))
  /** The open provider's settings as the server holds them; null for one never saved. */
  const [saved, setSaved] = useState<AiSettingsForm | null>(null)
  const [expanded, setExpanded] = useState<AiProvider | null>(null)
  /** An OpenAI-compatible provider being added: it has a row, and nothing is stored until it is saved. */
  const [draft, setDraft] = useState<AiProvider | null>(null)
  const [active, setActive] = useState<AiSettings['provider']>('none')
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [secretSavingAvailable, setSecretSavingAvailable] = useState(true)
  const [loading, setLoading] = useState(true)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [result, setResult] = useState<AiConnectionResult | null>(null)
  const [models, setModels] = useState<AiModelOption[] | null>(null)
  const [loadingModels, setLoadingModels] = useState(false)
  const [modelsError, setModelsError] = useState('')
  const [statuses, setStatuses] = useState<Partial<Record<AiProvider, AiProviderStatus>>>({})
  const [statusError, setStatusError] = useState('')
  const sequence = useRef(0)

  /** Health and usage per provider; the page still works without them. */
  const refreshStatus = useCallback(async () => {
    try {
      const list = await aiSettingsService.status()
      setStatuses(Object.fromEntries(list.map((status) => [status.provider, status])))
      setStatusError('')
    } catch (e) {
      setStatusError(statusErrorText(e))
    }
  }, [])

  const clearFeedback = () => {
    setError('')
    setMessage('')
    setResult(null)
  }

  const showDetails = useCallback(async (provider: AiProvider) => {
    const id = ++sequence.current
    // A list fetched for the provider open before, or still on its way, does not belong to this one.
    setModels(null)
    setModelsError('')
    setLoadingModels(false)
    setLoadingDetails(true)
    try {
      const data = await aiSettingsService.get(provider)
      if (id !== sequence.current) return
      setActive(data.provider)
      setSecretSavingAvailable(data.secretSavingAvailable)
      const stored = data.selectedProvider === provider ? makeForm(provider, data) : null
      setForm(stored ?? makeForm(provider))
      setSaved(stored)
      setSecrets(data.selectedProvider === provider ? (data.secrets ?? {}) : {})
    } catch (e) {
      if (id === sequence.current) setError(errorText(e, 'Không thể tải cấu hình AI.'))
    } finally {
      if (id === sequence.current) setLoadingDetails(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const currentSequence = sequence
    const settings = aiSettingsService
      .get()
      .then((data) => {
        if (cancelled) return
        setActive(data.provider)
        setSecretSavingAvailable(data.secretSavingAvailable)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorText(e, 'Không thể tải cấu hình AI.'))
      })
    const status = aiSettingsService
      .status()
      .then((list) => {
        if (!cancelled) setStatuses(Object.fromEntries(list.map((item) => [item.provider, item])))
      })
      .catch((e: unknown) => {
        if (!cancelled) setStatusError(statusErrorText(e))
      })
    void Promise.all([settings, status]).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
      currentSequence.current++
    }
  }, [])

  const toggleDetails = (provider: AiProvider | null) => {
    clearFeedback()
    // Leaving a provider that was being added drops it: nothing of it was stored.
    if (provider !== draft) setDraft(null)
    setExpanded(provider)
    if (provider) void showDetails(provider)
  }

  /** Opens an empty OpenAI-compatible provider to fill in, beside the ones already saved. */
  const addCompatible = () => {
    if (draft && !statuses[draft]) {
      setExpanded(draft)
      return
    }
    clearFeedback()
    // Always a key of its own: one that was used before still has that provider's usage and prices under
    // it. Only a server too old to list providers gets the kind's own key, the one such a server takes.
    const key: AiProvider = statusError ? 'compatible' : `compatible-${newId()}`
    setDraft(key)
    setExpanded(key)
    void showDetails(key)
  }

  const update = <K extends keyof AiSettingsForm>(key: K, value: AiSettingsForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setResult(null)
    setMessage('')
  }

  const save = async () => {
    setBusy(true)
    clearFeedback()
    try {
      const data = await aiSettingsService.save(form)
      setActive(data.provider)
      setSecrets(data.secrets ?? {})
      const stored = makeForm(form.provider, data)
      setForm(stored)
      setSaved(stored)
      setMessage('Đã lưu và đang dùng nhà cung cấp này.')
    } catch (e) {
      setError(errorText(e, 'Không thể lưu cấu hình AI.'))
    } finally {
      setBusy(false)
      void refreshStatus()
    }
  }

  /** Puts a provider in use with its saved settings; one never saved opens its details to be filled in. */
  const enable = async (provider: AiProvider) => {
    setBusy(true)
    clearFeedback()
    try {
      const saved = await aiSettingsService.get(provider)
      if (saved.selectedProvider !== provider || !saved.model) {
        setExpanded(provider)
        await showDetails(provider)
        setError('Nhập thông tin kết nối rồi bấm "Lưu và bật".')
        return
      }
      const data = await aiSettingsService.save(makeForm(provider, saved))
      setActive(data.provider)
      setMessage('Đã bật nhà cung cấp này.')
    } catch (e) {
      setExpanded(provider)
      await showDetails(provider)
      setError(errorText(e, 'Không thể bật nhà cung cấp này.'))
    } finally {
      setBusy(false)
      void refreshStatus()
    }
  }

  const disable = async () => {
    setBusy(true)
    clearFeedback()
    try {
      const data = await aiSettingsService.disable()
      setActive(data.provider)
      setMessage('Đã tắt AI của hệ thống.')
    } catch (e) {
      setError(errorText(e, 'Không thể tắt AI.'))
    } finally {
      setBusy(false)
      void refreshStatus()
    }
  }

  /** Deletes a saved OpenAI-compatible provider; the others keep their settings. */
  const remove = async (provider: AiProvider) => {
    setBusy(true)
    clearFeedback()
    try {
      await aiSettingsService.remove(provider)
      // Its row goes with the next status, so wait for that before closing it.
      await refreshStatus()
      setDraft(null)
      setExpanded(null)
      setMessage('Đã xóa nhà cung cấp.')
    } catch (e) {
      setError(errorText(e, 'Không thể xóa nhà cung cấp này.'))
    } finally {
      setBusy(false)
    }
  }

  const test = async () => {
    setBusy(true)
    clearFeedback()
    try {
      setResult(await aiSettingsService.test(form))
    } catch (e) {
      setError(errorText(e, 'Không thể kiểm tra kết nối.'))
    } finally {
      setBusy(false)
      // The check is a real call, so it moves the provider's health.
      void refreshStatus()
    }
  }

  const loadModels = async () => {
    // Opening another provider moves the sequence on, so a late answer is dropped.
    const id = sequence.current
    setLoadingModels(true)
    setModelsError('')
    try {
      const list = await aiSettingsService.models(form)
      if (id !== sequence.current) return
      setModels(list)
      if (list.length === 0)
        setModelsError(`Nhà cung cấp không trả về model nào. ${TYPE_MODEL_HINT}`)
    } catch (e) {
      if (id !== sequence.current) return
      // A 404 is this server lacking the listing, not the provider refusing it.
      const reason =
        e instanceof ApiError && e.status === 404
          ? 'Máy chủ chưa hỗ trợ lấy danh sách model.'
          : errorText(e, 'Không lấy được danh sách model.')
      setModelsError(`${reason} ${TYPE_MODEL_HINT}`)
    } finally {
      if (id === sequence.current) setLoadingModels(false)
    }
  }

  return {
    form,
    saved,
    expanded,
    draft,
    active,
    secrets,
    secretSavingAvailable,
    loading,
    loadingDetails,
    busy,
    error,
    message,
    result,
    models,
    loadingModels,
    modelsError,
    statuses,
    statusError,
    refreshStatus,
    loadModels,
    toggleDetails,
    addCompatible,
    update,
    save,
    enable,
    disable,
    remove,
    test,
  }
}
