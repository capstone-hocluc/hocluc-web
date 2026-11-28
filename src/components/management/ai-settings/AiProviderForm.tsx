import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import type { AiModelOption, AiSettingsForm } from '../../../services/aiSettingsService'
import ModelField from './ModelField'

type TextField = Exclude<keyof AiSettingsForm, 'provider' | 'vision'>
export default function AiProviderForm({
  form,
  secrets,
  disabled,
  models,
  loadingModels,
  modelsError,
  onLoadModels,
  onChange,
}: {
  form: AiSettingsForm
  secrets: Record<string, string>
  disabled: boolean
  models: AiModelOption[] | null
  loadingModels: boolean
  modelsError: string
  onLoadModels: () => void
  onChange: <K extends keyof AiSettingsForm>(key: K, value: AiSettingsForm[K]) => void
}) {
  // These providers get a PDF as page images, so the model has to read images.
  const readsImagesAsPages =
    form.provider === 'openai' || form.provider === 'cloudflare' || form.provider === 'compatible'
  const chosen = models?.find((model) => model.id === form.model)
  const field = (key: TextField, label: string, secret = false) => (
    <Field key={key} label={label}>
      <input
        className={fieldControlClass}
        type={secret ? 'password' : 'text'}
        autoComplete="off"
        value={form[key]}
        disabled={disabled}
        onChange={(event) => onChange(key, event.target.value)}
        placeholder={secret && secrets[key] ? `Đã lưu ${secrets[key]}` : undefined}
      />
    </Field>
  )
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {form.provider !== 'bedrock' &&
        field('apiKey', form.provider === 'compatible' ? 'Khóa API (tùy chọn)' : 'Khóa API', true)}
      {form.provider === 'bedrock' && (
        <>
          {field('accessKeyId', 'Access key ID', true)}
          {field('secretAccessKey', 'Secret access key', true)}
          {field('sessionToken', 'Session token (tùy chọn)', true)}
          {field('region', 'Khu vực AWS')}
        </>
      )}
      {form.provider === 'cloudflare' && field('accountId', 'Account ID')}
      {form.provider === 'compatible' && field('baseUrl', 'Địa chỉ API')}
      {form.provider === 'openai' && (
        <>
          {field('organization', 'Organization ID (tùy chọn)')}
          {field('project', 'Project ID (tùy chọn)')}
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button appearance="outline" disabled={disabled || loadingModels} onClick={onLoadModels}>
          {loadingModels ? 'Đang lấy danh sách...' : 'Lấy danh sách model'}
        </Button>
        {models && models.length > 0 && (
          <span className="text-sm text-text-secondary">{models.length} model</span>
        )}
      </div>
      {modelsError && (
        <div className="sm:col-span-2">
          <Notice tone="danger">{modelsError}</Notice>
        </div>
      )}
      <ModelField
        label="Model"
        value={form.model}
        models={models}
        disabled={disabled}
        onChange={(value, model) => {
          onChange('model', value)
          if (readsImagesAsPages && model?.vision != null) onChange('vision', model.vision)
        }}
      />
      <ModelField
        label="Model kiểm tra lại đề (tùy chọn)"
        value={form.reviewModel}
        models={models}
        optional
        disabled={disabled}
        onChange={(value) => onChange('reviewModel', value)}
      />
      <ModelField
        label="Model kiểm tra lần hai (tùy chọn)"
        value={form.secondReviewModel}
        models={models}
        optional
        disabled={disabled}
        onChange={(value) => onChange('secondReviewModel', value)}
      />
      {readsImagesAsPages && chosen?.vision === false && (
        <div className="sm:col-span-2">
          <Notice tone="warning">Model này không đọc được ảnh nên không đọc được đề PDF.</Notice>
        </div>
      )}
      {readsImagesAsPages && (
        <label className="flex items-center gap-3 self-end py-3 text-sm font-medium text-text-primary">
          <input
            type="checkbox"
            checked={form.vision}
            disabled={disabled}
            onChange={(event) => onChange('vision', event.target.checked)}
          />{' '}
          Model hỗ trợ ảnh
        </label>
      )}
    </div>
  )
}
