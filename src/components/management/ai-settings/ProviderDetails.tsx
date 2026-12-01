import Button from '../../console/button'
import Notice from '../../console/notice'
import Skeleton from '../../ui/Skeleton'
import type { useAiSettings } from '../../../hooks/useAiSettings'
import AiProviderForm from './AiProviderForm'

type AiSettingsState = ReturnType<typeof useAiSettings>

export default function ProviderDetails({ state }: { state: AiSettingsState }) {
  if (state.loadingDetails) return <Skeleton className="h-56 w-full" />
  const provider = state.form.provider
  const result = state.result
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
              {state.active === provider ? 'Lưu' : 'Lưu và bật'}
            </Button>
          </>
        }
      />
      {result && !result.ok && <Notice tone="danger">{result.error}</Notice>}
    </div>
  )
}
