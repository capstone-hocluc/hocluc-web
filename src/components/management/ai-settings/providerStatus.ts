import type { AiProvider, AiProviderStatus } from '../../../services/aiSettingsService'
import { providers } from './providers'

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

/** Providers in use first, then those already set up, then the rest, each group in the usual order. */
export function providerRows(
  active: string,
  statuses: Partial<Record<AiProvider, AiProviderStatus>>
): ProviderRow[] {
  return providers
    .map((provider) => {
      const status = statuses[provider.id]
      const setup: ProviderSetup =
        active === provider.id ? 'inUse' : status?.configured ? 'configured' : 'unset'
      return { ...provider, setup, status }
    })
    .sort((a, b) => SETUP_ORDER[a.setup] - SETUP_ORDER[b.setup])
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
