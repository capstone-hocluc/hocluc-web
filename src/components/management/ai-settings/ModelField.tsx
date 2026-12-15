import { useId, type ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import { fieldControlClass } from '../../console/form-field'
import SearchSelectField, { type SearchSelectOption } from '../../console/search-select-field'
import type { AiModelOption } from '../../../services/aiSettingsService'
import { readableModelName } from './model-name'

/** The model's name and its id; a provider that lists ids only (an OpenAI-compatible router) gets a name read from the id. */
function optionLabel(model: AiModelOption) {
  const name = model.name && model.name !== model.id ? model.name : readableModelName(model.id)
  return name !== model.id ? `${name} · ${model.id}` : model.id
}

/**
 * A model name: typed by hand until the provider's list is fetched, then picked from that list. A name the
 * list does not hold can still be used as typed.
 */
export default function ModelField({
  label,
  value,
  saved,
  models,
  optional,
  disabled,
  note,
  action,
  onChange,
}: {
  label: string
  value: string
  /** The value is the saved one, shown gray. */
  saved?: boolean
  models: AiModelOption[] | null
  optional?: boolean
  disabled: boolean
  /** Short text at the right end of the label row. */
  note?: string
  /** A control beside the field, such as the button that fetches the list. */
  action?: ReactNode
  onChange: (value: string, model?: AiModelOption) => void
}) {
  const id = useId()

  const loadPage = async (term: string) => {
    const list = models ?? []
    const needle = term.toLowerCase()
    const options: SearchSelectOption[] = list
      .filter(
        (model) =>
          model.id.toLowerCase().includes(needle) || model.name.toLowerCase().includes(needle)
      )
      .map((model) => ({ id: model.id, label: optionLabel(model) }))
    if (term && !list.some((model) => model.id === term)) {
      options.unshift({ id: term, label: `Dùng "${term}"`, selectedLabel: term })
    }
    if (optional && !term) options.unshift({ id: '', label: 'Không dùng' })
    return { options, last: true }
  }

  const known = models?.find((model) => model.id === value)
  const savedClass = saved ? 'text-text-tertiary' : undefined
  return (
    <div className="flex flex-col gap-2 text-sm font-medium text-text-primary">
      <div className="flex items-center justify-between gap-2">
        {/* The picker names itself; the label points at the typed input only. */}
        <label htmlFor={models ? undefined : id}>{label}</label>
        {note && <span className="text-xs font-normal text-text-tertiary">{note}</span>}
      </div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {models ? (
            <SearchSelectField
              ariaLabel={label}
              value={value}
              selectedLabel={known ? optionLabel(known) : value}
              placeholder={optional ? 'Không dùng' : 'Chọn model'}
              searchPlaceholder="Tìm model hoặc nhập tên"
              disabled={disabled}
              triggerClassName={savedClass}
              loadPage={loadPage}
              onChange={(next) =>
                onChange(
                  next,
                  models.find((model) => model.id === next)
                )
              }
            />
          ) : (
            <input
              id={id}
              className={cn(fieldControlClass, savedClass)}
              autoComplete="off"
              value={value}
              disabled={disabled}
              onChange={(event) => onChange(event.target.value)}
              placeholder="Nhập tên model"
            />
          )}
        </div>
        {action}
      </div>
    </div>
  )
}
