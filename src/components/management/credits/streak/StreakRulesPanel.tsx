import { useState, type FormEvent } from 'react'
import { streakAdminService, type StreakRules } from '../../../../services/streakAdminService'
import Button from '../../../console/button'
import Field, { fieldControlClass } from '../../../console/form-field'
import Notice from '../../../console/notice'
import { crudError } from '../../crud/crud-errors'
import MilestoneRows from './MilestoneRows'
import { RULE_FIELDS, draftOf, rulesOf } from './streak-rules-draft'

/** The streak rules. Only an administrator changes them; managers and staff read the same form, locked. */
export default function StreakRulesPanel({
  rules,
  canEdit,
  onSaved,
}: {
  rules: StreakRules
  canEdit: boolean
  onSaved: (rules: StreakRules) => void
}) {
  const [draft, setDraft] = useState(() => draftOf(rules))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const locked = !canEdit || busy

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = rulesOf(draft)
    if (typeof next === 'string') {
      setError(next)
      setMessage(null)
      return
    }
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const saved = await streakAdminService.saveRules(next)
      setDraft(draftOf(saved))
      setMessage('Đã lưu quy tắc chuỗi.')
      onSaved(saved)
    } catch (e) {
      setError(crudError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-5 rounded-2xl border border-card-border bg-card-background p-5"
    >
      <h3 className="text-base font-semibold text-text-primary">Quy tắc chuỗi</h3>
      {error && <Notice tone="danger">{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {RULE_FIELDS.map((field) => (
          <Field key={field.key} label={field.label}>
            <input
              type="number"
              value={draft.values[field.key]}
              min={field.min}
              max={field.max}
              step={1}
              disabled={locked}
              onChange={(e) => setDraft((d) => ({ ...d, values: { ...d.values, [field.key]: e.target.value } }))}
              className={fieldControlClass}
            />
          </Field>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold text-text-primary">Mốc thưởng</h4>
        <MilestoneRows rows={draft.milestones} disabled={locked} onChange={(milestones) => setDraft((d) => ({ ...d, milestones }))} />
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>
            {busy ? 'Đang lưu...' : 'Lưu'}
          </Button>
        </div>
      )}
    </form>
  )
}
