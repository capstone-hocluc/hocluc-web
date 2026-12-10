import { useModelPrice } from '../../../hooks/useModelPrice'
import type { AiModelUsage, AiUsageProvider } from '../../../services/aiSettingsService'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'

export default function ModelPriceDialog({
  provider,
  model,
  refreshStatus,
  onClose,
}: {
  provider: AiUsageProvider
  model: AiModelUsage
  refreshStatus: () => Promise<void>
  onClose: () => void
}) {
  const { busy, error, save } = useModelPrice(provider, model.model, refreshStatus, onClose)

  return (
    <ConsoleDialog
      open
      title={`Giá model ${model.model}`}
      maxWidth={400}
      onClose={onClose}
      dismissable={!busy}
      onSubmit={(event) => {
        const data = new FormData(event.currentTarget)
        void save(String(data.get('input') ?? ''), String(data.get('output') ?? ''))
      }}
      footer={
        <>
          <Button appearance="outline" disabled={busy} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy ? 'Đang lưu...' : 'Lưu'}
          </Button>
        </>
      }
    >
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
        <Field label="Giá token vào (USD / triệu token)">
          <input
            name="input"
            type="number"
            aria-required="true"
            step="any"
            defaultValue={model.inputUsdPerMillion ?? ''}
            className={fieldControlClass}
            placeholder="Ví dụ: 0.5"
          />
        </Field>
        <Field label="Giá token ra (USD / triệu token)">
          <input
            name="output"
            type="number"
            aria-required="true"
            step="any"
            defaultValue={model.outputUsdPerMillion ?? ''}
            className={fieldControlClass}
            placeholder="Ví dụ: 1.5"
          />
        </Field>
        {error && <Notice tone="danger" role="alert">{error}</Notice>}
      </fieldset>
    </ConsoleDialog>
  )
}
