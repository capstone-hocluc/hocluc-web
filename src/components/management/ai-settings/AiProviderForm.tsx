import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import { RefreshCw } from '../../console/icons'
import Notice from '../../console/notice'
import { Checkbox } from '../../tailgrids/core/checkbox'
import {
  providerKind,
  type AiModelOption,
  type AiSettingsForm,
} from '../../../services/aiSettingsService'
import ModelField from './ModelField'

type TextField = Exclude<keyof AiSettingsForm, 'provider' | 'vision'>
export default function AiProviderForm({
  form,
  saved,
  secrets,
  disabled,
  models,
  loadingModels,
  modelsError,
  onLoadModels,
  onChange,
  actions,
}: {
  form: AiSettingsForm
  /** The settings as saved; a field still holding its saved value reads gray. */
  saved: AiSettingsForm | null
  secrets: Record<string, string>
  disabled: boolean
  models: AiModelOption[] | null
  loadingModels: boolean
  modelsError: string
  onLoadModels: () => void
  onChange: <K extends keyof AiSettingsForm>(key: K, value: AiSettingsForm[K]) => void
  /** Buttons on the last row, at its right end. */
  actions: ReactNode
}) {
  const kind = providerKind(form.provider)
  // These providers get a PDF as page images, so the model has to read images.
  const readsImagesAsPages = kind === 'openai' || kind === 'cloudflare' || kind === 'compatible'
  const chosen = models?.find((model) => model.id === form.model)
  const isSaved = (key: TextField) => form[key] !== '' && form[key] === saved?.[key]
  const field = (key: TextField, label: string, secret = false) => (
    <Field key={key} label={label}>
      <input
        className={cn(fieldControlClass, isSaved(key) && 'text-text-tertiary')}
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kind === 'compatible' && field('name', 'Tên')}
        {kind === 'compatible' && field('baseUrl', 'Địa chỉ API')}
        {kind !== 'bedrock' &&
          field('apiKey', kind === 'compatible' ? 'Khóa API (tùy chọn)' : 'Khóa API', true)}
        {kind === 'bedrock' && (
          <>
            {field('accessKeyId', 'Access key ID', true)}
            {field('secretAccessKey', 'Secret access key', true)}
            {field('sessionToken', 'Session token (tùy chọn)', true)}
            {field('region', 'Khu vực AWS')}
          </>
        )}
        {kind === 'cloudflare' && field('accountId', 'Account ID')}
        {kind === 'openai' && (
          <>
            {field('organization', 'Organization ID (tùy chọn)')}
            {field('project', 'Project ID (tùy chọn)')}
          </>
        )}
        <ModelField
          label="Model"
          value={form.model}
          saved={isSaved('model')}
          models={models}
          disabled={disabled}
          note={
            loadingModels
              ? 'Đang lấy danh sách...'
              : models && models.length > 0
                ? `${models.length} model`
                : undefined
          }
          action={
            <Button
              appearance="outline"
              size="icon"
              className="size-10 shrink-0"
              aria-label="Lấy danh sách model"
              title="Lấy danh sách model"
              disabled={disabled || loadingModels}
              onClick={onLoadModels}
            >
              <RefreshCw size={16} className={loadingModels ? 'animate-spin' : undefined} />
            </Button>
          }
          onChange={(value, model) => {
            onChange('model', value)
            if (readsImagesAsPages && model?.vision != null) onChange('vision', model.vision)
          }}
        />
        <ModelField
          label="Model kiểm tra lại đề (tùy chọn)"
          value={form.reviewModel}
          saved={isSaved('reviewModel')}
          models={models}
          optional
          disabled={disabled}
          onChange={(value) => onChange('reviewModel', value)}
        />
        <ModelField
          label="Model kiểm tra lần hai (tùy chọn)"
          value={form.secondReviewModel}
          saved={isSaved('secondReviewModel')}
          models={models}
          optional
          disabled={disabled}
          onChange={(value) => onChange('secondReviewModel', value)}
        />
        <ModelField
          label="Model đọc đề ảnh (xem trước)"
          value={form.photoPreviewModel}
          saved={isSaved('photoPreviewModel')}
          models={models}
          optional
          disabled={disabled}
          onChange={(value) => onChange('photoPreviewModel', value)}
        />
      </div>
      {modelsError && <Notice tone="danger">{modelsError}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        {readsImagesAsPages && !form.vision && (
          <Notice tone="warning" className="min-w-0 flex-1">
            {chosen?.vision === false
              ? 'Model này không đọc được ảnh nên không đọc được đề PDF.'
              : 'Chưa bật "Model hỗ trợ ảnh" nên không đọc được đề PDF.'}
          </Notice>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {readsImagesAsPages && (
            <Checkbox
              className="mr-2 text-sm font-medium text-text-primary"
              isSelected={form.vision}
              isDisabled={disabled}
              onChange={(selected) => onChange('vision', selected)}
            >
              Model hỗ trợ ảnh
            </Checkbox>
          )}
          {actions}
        </div>
      </div>
    </div>
  )
}
