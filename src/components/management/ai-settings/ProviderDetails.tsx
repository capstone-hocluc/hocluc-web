import Button from '../../console/button'
import Notice from '../../console/notice'
import Skeleton from '../../ui/Skeleton'
import type { useAiSettings } from '../../../hooks/useAiSettings'
import AiProviderForm from './AiProviderForm'

type AiSettingsState = ReturnType<typeof useAiSettings>

export default function ProviderDetails({ state }: { state: AiSettingsState }) {
  if (state.loadingDetails) return <Skeleton className="h-72 w-full" />
  const provider = state.form.provider
  return (
    <div className="flex flex-col gap-5">
      {(provider === 'openai' || provider === 'cloudflare' || provider === 'compatible') && (
        <Notice tone="info">PDF được chuyển thành ảnh; chọn model hỗ trợ ảnh để đọc đề thi.</Notice>
      )}
      {provider === 'bedrock' && (
        <Notice tone="info">Tích hợp Bedrock hiện dùng model Claude hỗ trợ Messages API.</Notice>
      )}
      <AiProviderForm
        form={state.form}
        secrets={state.secrets}
        disabled={state.busy}
        models={state.models}
        loadingModels={state.loadingModels}
        modelsError={state.modelsError}
        onLoadModels={() => void state.loadModels()}
        onChange={state.update}
      />
      {state.result && (
        <Notice tone={state.result.ok ? 'info' : 'danger'}>
          {state.result.ok
            ? `Kết nối thành công · ${state.result.model} · ${state.result.latencyMs} ms`
            : state.result.error}
        </Notice>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          variant={state.result ? (state.result.ok ? 'success' : 'danger') : 'primary'}
          appearance={state.result?.ok ? 'fill' : 'outline'}
          disabled={state.busy}
          onClick={() => void state.test()}
        >
          Kiểm tra kết nối
        </Button>
        <Button disabled={state.busy} onClick={() => void state.save()}>
          {state.active === provider ? 'Lưu' : 'Lưu và bật'}
        </Button>
      </div>
    </div>
  )
}
