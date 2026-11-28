import Status from '../../console/status'
import type { AiProviderStatus } from '../../../services/aiSettingsService'

/** Whether the provider's latest call was answered; red when it failed. */
export default function ProviderHealth({ status }: { status?: AiProviderStatus }) {
  if (!status || status.health === 'UNKNOWN') {
    return (
      <span className="text-text-subtle" title="Chưa có lượt gọi">
        —
      </span>
    )
  }
  return status.health === 'OK' ? (
    <Status tone="success">Hoạt động</Status>
  ) : (
    <Status tone="danger">Lỗi</Status>
  )
}
