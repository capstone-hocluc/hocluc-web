import {
  isCompatibleProvider,
  type AiProvider,
  type AiProviderStatus,
} from '../../../services/aiSettingsService'
import { COMPATIBLE_LABEL, compatibleLogo, NEW_COMPATIBLE_LABEL, providers } from './providers'

export type ProviderSetup = 'inUse' | 'configured' | 'unset'

export interface ProviderRow {
  id: AiProvider
  label: string
  logo: string
  setup: ProviderSetup
  status?: AiProviderStatus
}

const SETUP_ORDER: Record<ProviderSetup, number> = { inUse: 0, configured: 1, unset: 2 }

export const SETUP_LABEL: Record<ProviderSetup, string> = {
  inUse: 'Đang hoạt động',
  configured: 'Đã cấu hình',
  unset: 'Chưa cấu hình',
}

/**
 * Providers in use first, then those already set up, then the rest, each group in the usual order. The saved
 * OpenAI-compatible providers follow the fixed ones, and `draft` is one being added that is not saved yet.
 */
export function providerRows(
  active: string,
  statuses: Partial<Record<AiProvider, AiProviderStatus>>,
  draft: AiProvider | null
): ProviderRow[] {
  const row = (id: AiProvider, label: string, logo: string): ProviderRow => {
    const status = statuses[id]
    const setup: ProviderSetup = active === id ? 'inUse' : status?.configured ? 'configured' : 'unset'
    return { id, label, logo, setup, status }
  }
  const compatible = (Object.keys(statuses) as AiProvider[]).filter(isCompatibleProvider)
  if (draft && !statuses[draft]) compatible.push(draft)
  return [
    ...providers.map((provider) => row(provider.id, provider.label, provider.logo)),
    ...compatible.map((id) =>
      row(
        id,
        statuses[id]?.name || (statuses[id] ? COMPATIBLE_LABEL : NEW_COMPATIBLE_LABEL),
        compatibleLogo
      )
    ),
  ].sort((a, b) => SETUP_ORDER[a.setup] - SETUP_ORDER[b.setup])
}

const counts = new Intl.NumberFormat('vi-VN')
const compact = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 })
const usd = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 4 })

export const formatCount = (value: number) => counts.format(value)
export const formatTokens = (value: number) => compact.format(value)
export const formatUsd = (value: number) => `$${usd.format(value)}`

export function formatTime(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}
