import { request } from '../lib/api'

export type AiProviderKind =
  | 'anthropic'
  | 'openai'
  | 'gemini'
  | 'bedrock'
  | 'cloudflare'
  | 'compatible'
/**
 * A provider's key. There is one provider of each kind except the OpenAI-compatible ones, of which there can
 * be several: the first is `compatible` and each further one `compatible-<id>`.
 */
export type AiProvider = AiProviderKind | `compatible-${string}`
export const isCompatibleProvider = (provider: string) =>
  provider === 'compatible' || provider.startsWith('compatible-')
export const providerKind = (provider: AiProvider): AiProviderKind =>
  isCompatibleProvider(provider) ? 'compatible' : (provider as AiProviderKind)
/** Whose calls are counted: the model providers, and Jev, which labels questions and picks a question's subject. */
export type AiUsageProvider = AiProvider | 'jev'
export interface AiSettings {
  provider: AiProvider | 'none'
  selectedProvider?: AiProvider | 'none' | null
  source: 'environment' | 'database'
  secretSavingAvailable: boolean
  model?: string | null
  reviewModel?: string | null
  secondReviewModel?: string | null
  photoPreviewModel?: string | null
  baseUrl?: string | null
  region?: string | null
  accountId?: string | null
  organization?: string | null
  project?: string | null
  vision?: boolean
  secrets?: Record<string, string>
  /** The name saved for an OpenAI-compatible provider. */
  name?: string | null
}
export interface AiSettingsForm {
  provider: AiProvider
  name: string
  model: string
  reviewModel: string
  secondReviewModel: string
  photoPreviewModel: string
  baseUrl: string
  region: string
  accountId: string
  organization: string
  project: string
  vision: boolean
  apiKey: string
  accessKeyId: string
  secretAccessKey: string
  sessionToken: string
}
export interface AiConnectionResult {
  ok: boolean
  model: string
  latencyMs?: number
  error?: string | null
}
/** A chat model a provider offers; `vision` is null when the provider does not say whether it reads images. */
export interface AiModelOption {
  id: string
  name: string
  vision: boolean | null
}
export interface AiUsageTotals {
  calls: number
  failures: number
  inputTokens: number
  outputTokens: number
  costUsd?: number | null
  costComplete?: boolean
}
export interface AiModelUsage extends AiUsageTotals {
  model: string
  inputUsdPerMillion?: number | null
  outputUsdPerMillion?: number | null
}
interface AiModelPrice {
  provider: AiUsageProvider
  model: string
  inputUsdPerMillion: number
  outputUsdPerMillion: number
}
/** A provider's health from its latest call (`ERROR` when the latest one failed) and its use over 30 days. */
export interface AiProviderStatus {
  provider: AiUsageProvider
  /** What to call an OpenAI-compatible provider; the others are named by the page. */
  name?: string | null
  inUse: boolean
  configured: boolean
  health: 'OK' | 'ERROR' | 'UNKNOWN'
  lastSuccessAt: string | null
  lastFailureAt: string | null
  lastError: string | null
  today: AiUsageTotals
  week: AiUsageTotals
  month: AiUsageTotals
  models: AiModelUsage[]
}
const endpoint = '/api/v1/admin/ai-settings'

export const aiSettingsService = {
  async get(provider?: AiProvider) {
    const response = await request<AiSettings>(
      `${endpoint}${provider ? `?provider=${encodeURIComponent(provider)}` : ''}`,
      { auth: true }
    )
    if (!response.data) throw new Error('Không thể tải cấu hình AI.')
    return response.data
  },
  async status() {
    const response = await request<AiProviderStatus[]>(`${endpoint}/status`, { auth: true })
    if (!response.data) throw new Error('Không tải được trạng thái nhà cung cấp.')
    return response.data
  },
  async savePrice(price: AiModelPrice) {
    const response = await request<AiModelPrice & { updatedAt: string }>(`${endpoint}/prices`, {
      auth: true,
      method: 'PUT',
      body: price,
    })
    if (!response.data) throw new Error('Không thể lưu giá model.')
    return response.data
  },
  async save(form: AiSettingsForm) {
    const response = await request<AiSettings>(endpoint, { auth: true, method: 'PUT', body: form })
    if (!response.data) throw new Error('Không thể lưu cấu hình AI.')
    return response.data
  },
  /** Turns the system AI off; each provider's saved settings stay for when it is turned on again. */
  async disable() {
    const response = await request<AiSettings>(endpoint, {
      auth: true,
      method: 'PUT',
      body: { provider: 'none' },
    })
    if (!response.data) throw new Error('Không thể tắt AI.')
    return response.data
  },
  /** Deletes one OpenAI-compatible provider; the server refuses the one in use. */
  async remove(provider: AiProvider) {
    await request(`${endpoint}/providers/${encodeURIComponent(provider)}`, {
      auth: true,
      method: 'DELETE',
    })
  },
  async test(form: AiSettingsForm) {
    const response = await request<AiConnectionResult>(`${endpoint}/test`, {
      auth: true,
      method: 'POST',
      body: form,
      timeoutMs: 330_000,
    })
    if (!response.data) throw new Error('Không thể kiểm tra kết nối.')
    return response.data
  },
  /** The provider's chat models, read with the keys on the form or, where a key is blank, the saved one. */
  async models(form: AiSettingsForm) {
    const response = await request<AiModelOption[]>(`${endpoint}/models`, {
      auth: true,
      method: 'POST',
      body: form,
      timeoutMs: 60_000,
    })
    if (!response.data) throw new Error('Không lấy được danh sách model.')
    return response.data
  },
}
