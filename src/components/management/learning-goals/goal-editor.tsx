import { useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import SearchSelectField from '../../console/search-select-field'
import { Checkbox } from '../../tailgrids/core/checkbox'
import { getErrorMessage } from '../../../lib/errors'
import { getAdminGoals, saveGoal, type GoalEntry, type GoalKind } from '../../../services/learningGoalService'

export default function GoalEditor({ kind, entry, universityId, onClose, onSaved }: {
  kind: GoalKind; entry: GoalEntry | null; universityId: string; onClose: () => void; onSaved: () => void
}) {
  const [code, setCode] = useState(entry?.code ?? '')
  const [name, setName] = useState(entry?.name ?? '')
  const [parent, setParent] = useState(entry?.universityId ?? universityId)
  const [active, setActive] = useState(entry?.active ?? true)
  const [referenceScore, setReferenceScore] = useState(entry?.referenceScore == null ? '' : String(entry.referenceScore))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const noun = kind === 'universities' ? 'trường' : 'ngành'
  async function save() {
    if (!name.trim() || !code.trim() || (kind === 'majors' && !parent)) { setError('Điền đầy đủ các mục bắt buộc.'); return }
    const score = referenceScore === '' ? null : Number(referenceScore)
    if (kind === 'majors' && score != null && (!Number.isInteger(score) || score < 0 || score > 1200)) { setError('Điểm chuẩn tham khảo phải từ 0 đến 1200.'); return }
    setBusy(true); setError('')
    try {
      await saveGoal(kind, entry?.id ?? null, { code: code.trim(), name: name.trim(), active, ...(kind === 'majors' ? { universityId: parent, referenceScore: score } : {}) })
      onSaved()
    } catch (reason) { setError(getErrorMessage(reason)) } finally { setBusy(false) }
  }
  return <ConsoleDialog open onClose={onClose} dismissable={!busy} title={`${entry ? 'Sửa' : 'Thêm'} ${noun}`} onSubmit={() => void save()}
    footer={<><Button appearance="outline" disabled={busy} onClick={onClose}>Hủy</Button><Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</Button></>}>
    <div className="space-y-4">
      {error && <Notice tone="danger"><span role="alert">{error}</span></Notice>}
      {kind === 'majors' && <Field label="Trường đại học" required><SearchSelectField ariaLabel="Trường của ngành" value={parent} selectedLabel={entry?.universityName} disabled={busy || Boolean(entry)} placeholder="Chọn trường" onChange={setParent}
        loadPage={async (search, page) => { const result = await getAdminGoals('universities', { search, page, size: 20, active: 'true' }); return { options: result.content.map(item => ({ id: item.id, label: `${item.code} · ${item.name}` })), last: result.last } }} /></Field>}
      <Field label={`Mã ${noun}`} required><input aria-label={`Mã ${noun}`} required maxLength={40} className={fieldControlClass} value={code} disabled={busy} onChange={event => setCode(event.target.value)} /></Field>
      <Field label={`Tên ${noun}`} required><input aria-label={`Tên ${noun}`} required maxLength={200} className={fieldControlClass} value={name} disabled={busy} onChange={event => setName(event.target.value)} /></Field>
      {kind === 'majors' && <Field label="Điểm chuẩn tham khảo"><input aria-label="Điểm chuẩn tham khảo" inputMode="numeric" maxLength={4} placeholder="Không bắt buộc" className={fieldControlClass} value={referenceScore} disabled={busy} onChange={event => setReferenceScore(event.target.value.replace(/\D/g, ''))} /></Field>}
      <Checkbox isSelected={active} onChange={setActive} isDisabled={busy}>Cho học viên lựa chọn</Checkbox>
    </div>
  </ConsoleDialog>
}
