import { fieldControlClass } from '../../console/form-field'
import SearchSelectField, { type SearchSelectOption } from '../../console/search-select-field'
import type { AiModelOption } from '../../../services/aiSettingsService'

function optionLabel(model: AiModelOption) {
  return model.name && model.name !== model.id ? `${model.name} · ${model.id}` : model.id
}

/**
 * A model name: typed by hand until the provider's list is fetched, then picked from that list. A name the
 * list does not hold can still be used as typed.
 */
export default function ModelField({
  label,
  value,
  models,
  optional,
  disabled,
  onChange,
}: {
  label: string
  value: string
  models: AiModelOption[] | null
  optional?: boolean
  disabled: boolean
  onChange: (value: string, model?: AiModelOption) => void
}) {
  if (!models) {
    return (
      <label className="flex flex-col gap-2 text-sm font-medium text-text-primary">
        <span>{label}</span>
        <input
          className={fieldControlClass}
          autoComplete="off"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    )
  }

  const loadPage = async (term: string) => {
    const needle = term.toLowerCase()
    const options: SearchSelectOption[] = models
      .filter(
        (model) =>
          model.id.toLowerCase().includes(needle) || model.name.toLowerCase().includes(needle)
      )
      .map((model) => ({ id: model.id, label: optionLabel(model) }))
    if (term && !models.some((model) => model.id === term)) {
      options.unshift({ id: term, label: `Dùng "${term}"` })
    }
    if (optional && !term) options.unshift({ id: '', label: 'Không dùng' })
    return { options, last: true }
  }

  const known = models.find((model) => model.id === value)
  return (
    <div className="flex flex-col gap-2 text-sm font-medium text-text-primary">
      <span>{label}</span>
      <SearchSelectField
        ariaLabel={label}
        value={value}
        selectedLabel={known ? optionLabel(known) : value}
        placeholder={optional ? 'Không dùng' : 'Chọn model'}
        searchPlaceholder="Tìm model hoặc nhập tên"
        disabled={disabled}
        loadPage={loadPage}
        onChange={(id) =>
          onChange(
            id,
            models.find((model) => model.id === id)
          )
        }
      />
    </div>
  )
}
