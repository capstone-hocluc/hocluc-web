import { useState } from 'react'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import Notice from '../../console/notice'
import Skeleton from '../../ui/Skeleton'
import type { useAiSettings } from '../../../hooks/useAiSettings'
import { isCompatibleProvider } from '../../../services/aiSettingsService'
import AiProviderForm from './AiProviderForm'

type AiSettingsState = ReturnType<typeof useAiSettings>

export default function ProviderDetails({ state }: { state: AiSettingsState }) {
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  if (state.loadingDetails) return <Skeleton className="h-56 w-full" />
  const provider = state.form.provider
  const result = state.result
  const inUse = state.active === provider
  // The providers the admin added can be deleted once saved; one not saved yet is only being filled in.
  // The server answers for a provider it has no settings for too, so a saved one is told by its model.
  const added = isCompatibleProvider(provider)
  const stored = Boolean(state.saved?.model)
  return (
    <div className="flex flex-col gap-4">
      {provider === 'bedrock' && (
        <Notice tone="info">Tích hợp Bedrock hiện dùng model Claude hỗ trợ Messages API.</Notice>
      )}
      <AiProviderForm
        form={state.form}
        saved={state.saved}
        secrets={state.secrets}
        disabled={state.busy}
        models={state.models}
        loadingModels={state.loadingModels}
        modelsError={state.modelsError}
        onLoadModels={() => void state.loadModels()}
        onChange={state.update}
        actions={
          <>
            {added && stored && (
              <Button
                variant="danger"
                appearance="outline"
                disabled={state.busy || inUse}
                title={inUse ? 'Đang dùng nên chưa xóa được' : undefined}
                onClick={() => setConfirmingRemove(true)}
              >
                Xóa
              </Button>
            )}
            {added && !stored && (
              <Button
                appearance="outline"
                disabled={state.busy}
                onClick={() => state.toggleDetails(null)}
              >
                Hủy
              </Button>
            )}
            <Button
              variant={result ? (result.ok ? 'success' : 'danger') : 'primary'}
              appearance={result?.ok ? 'fill' : 'outline'}
              title={result?.ok ? result.model : undefined}
              disabled={state.busy}
              onClick={() => void state.test()}
            >
              {result?.ok ? `Đã kết nối · ${result.latencyMs} ms` : 'Kiểm tra kết nối'}
            </Button>
            <Button disabled={state.busy} onClick={() => void state.save()}>
              {inUse ? 'Lưu' : 'Lưu và bật'}
            </Button>
          </>
        }
      />
      {result && !result.ok && <Notice tone="danger">{result.error}</Notice>}
      {confirmingRemove && (
        <ConfirmDialog
          title="Xóa nhà cung cấp này?"
          description="Địa chỉ, khóa và model đã lưu của nhà cung cấp này sẽ bị xóa. Các nhà cung cấp khác không đổi."
          cancelLabel="Huỷ"
          confirmLabel="Xóa"
          variant="danger"
          busy={state.busy}
          onCancel={() => setConfirmingRemove(false)}
          onConfirm={() => {
            void state.remove(provider).then(() => setConfirmingRemove(false))
          }}
        />
      )}
    </div>
  )
}