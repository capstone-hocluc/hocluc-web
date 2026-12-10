import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import type { useJevSettings } from '../../../hooks/useJevSettings'
import type { useJevUsage } from '../../../hooks/useJevUsage'
import ProviderUsage from './ProviderUsage'

type JevState = ReturnType<typeof useJevSettings>
type JevUsage = ReturnType<typeof useJevUsage>

/** Jev's usage and connection settings, right under its row. */
export default function JevPanel({ state, usage }: { state: JevState; usage: JevUsage }) {
  const used = usage.status
  const result = state.result
  const controlClass = (key: 'baseUrl' | 'model') =>
    cn(
      fieldControlClass,
      state.form[key] !== '' && state.form[key] === state.saved[key] && 'text-text-tertiary'
    )
  return (
    <section
      aria-label="TypeSafe Jev"
      className="flex flex-col gap-4 border-t border-card-border bg-background-gray-secondary/40 px-5 py-4"
    >
      {/* Nothing to show before Jev has been called. */}
      {used && (used.month.calls > 0 || used.health !== 'UNKNOWN') && (
        <ProviderUsage status={used} refreshStatus={usage.refresh} />
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Địa chỉ Jev">
          <input
            className={controlClass('baseUrl')}
            value={state.form.baseUrl}
            disabled={state.busy}
            onChange={(e) => state.update('baseUrl', e.target.value)}
            placeholder="https://..."
          />
        </Field>
        <Field label="Model Jev">
          <input
            className={controlClass('model')}
            value={state.form.model}
            disabled={state.busy}
            onChange={(e) => state.update('model', e.target.value)}
            placeholder="Nhập tên model"
          />
        </Field>
        <Field label="Khóa API Jev">
          <input
            className={fieldControlClass}
            type="password"
            autoComplete="off"
            value={state.form.apiKey}
            placeholder={state.masked ? `Đã lưu ${state.masked}` : undefined}
            disabled={state.busy}
            onChange={(e) => state.update('apiKey', e.target.value)}
          />
        </Field>
      </div>
      {result && !result.ok && <Notice tone="danger">{result.error}</Notice>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant={result ? (result.ok ? 'success' : 'danger') : 'primary'}
          appearance={result?.ok ? 'fill' : 'outline'}
          title={result?.ok ? result.model : undefined}
          disabled={state.busy}
          onClick={() => void state.test()}
        >
          {result?.ok ? `Đã kết nối Jev · ${result.latencyMs} ms` : 'Kiểm tra kết nối Jev'}
        </Button>
        <Button disabled={state.busy} onClick={() => void state.save()}>
          Lưu Jev
        </Button>
      </div>
    </section>
  )
}
