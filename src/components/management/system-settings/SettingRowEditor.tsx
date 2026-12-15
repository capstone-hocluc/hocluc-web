import { useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field, { fieldControlClass } from '../../console/form-field'
import { Pencil } from '../../console/icons'

type Props = { label: string; value: string | number; busy: boolean; type?: 'number' | 'text' | 'url'; min?: number; max?: number; step?: number; onSave: (value: string) => Promise<boolean | undefined> }
export default function SettingRowEditor({ label, value, busy, type = 'number', min, max, step, onSave }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(String(value ?? ''))
  const [error, setError] = useState('')
  async function submit() {
    const number = Number(draft)
    if (type === 'number' && (draft.trim() === '' || !Number.isFinite(number) || (min !== undefined && number < min) || (max !== undefined && number > max) || (step === 1 && !Number.isInteger(number)))) { setError('Giá trị không hợp lệ.'); return }
    setError('')
    if (await onSave(draft)) setEditing(false)
    else setError('Không thể lưu cấu hình. Vui lòng kiểm tra giá trị và thử lại.')
  }
  return <>
    <Button size="icon" appearance="ghost" aria-label={`Sửa ${label}`} title={`Sửa ${label}`} disabled={busy} onClick={() => { setDraft(String(value ?? '')); setError(''); setEditing(true) }}><Pencil size={18} aria-hidden="true" /></Button>
    <ConsoleDialog open={editing} title="Sửa cấu hình" onClose={() => { if (!busy) setEditing(false) }} dismissable={!busy} onSubmit={() => void submit()} footer={<><Button appearance="outline" disabled={busy} onClick={() => setEditing(false)}>Hủy</Button><Button type="submit" disabled={busy}>Lưu</Button></>}>
      <Field label={label}><input autoFocus aria-label={label} aria-invalid={!!error} type={type} min={min} max={max} step={step} value={draft} disabled={busy} className={fieldControlClass} onChange={(e) => { setDraft(e.target.value); setError('') }} /></Field>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </ConsoleDialog>
  </>
}
