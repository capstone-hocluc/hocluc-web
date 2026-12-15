import Status from '../../console/status'
import type { AiProviderStatus } from '../../../services/aiSettingsService'
import { formatTime } from './providerStatus'

/**
 * Whether the provider's latest call was answered; red when it failed. When it last answered and last failed
 * are on hover.
 */
export default function ProviderHealth({ status }: { status?: AiProviderStatus }) {
  if (!status || status.health === 'UNKNOWN') {
    return (
      <span className="text-text-subtle" title="Chưa có lượt gọi">
        —
      </span>
    )
  }
  const times = [
    status.lastSuccessAt && `Gọi được gần nhất ${formatTime(status.lastSuccessAt)}`,
    status.lastFailureAt && `Lỗi gần nhất ${formatTime(status.lastFailureAt)}`,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <span title={times || undefined}>
      {status.health === 'OK' ? (
        <Status tone="success">Tốt</Status>
      ) : (
        <Status tone="danger">Lỗi</Status>
      )}
    </span>
  )
}