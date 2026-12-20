import { useState, type FormEvent } from 'react'
import { CREDIT_UNIT } from '../../../../lib/credits'
import { rewardCampaignService, type RewardCampaign, type RewardTrigger } from '../../../../services/rewardCampaignService'
import Button from '../../../console/button'
import DateTimeField from '../../../console/date-time-field'
import ConsoleDialog from '../../../console/dialog'
import Field, { fieldControlClass } from '../../../console/form-field'
import Notice from '../../../console/notice'
import SelectField from '../../../console/select-field'
import Switch from '../../../console/switch'
import { crudError } from '../../crud/crud-errors'
import { draftOf, inputOf, withTrigger, type RewardDraft, type RewardLimit } from './reward-campaign-draft'
import { CALCULATIONS_FOR, CALCULATION_LABELS, TRIGGER_LABELS, isPurchase } from './reward-campaign-labels'

const TRIGGERS = (Object.keys(TRIGGER_LABELS) as RewardTrigger[]).map((id) => ({ id, label: TRIGGER_LABELS[id] }))
const LIMITS: { id: RewardLimit; label: string }[] = [
  { id: 'FIRST', label: 'Chỉ lần mua đầu tiên' },
  { id: 'ONCE', label: 'Mỗi học viên một lần' },
  { id: 'EACH', label: 'Mỗi đơn hàng' },
]

function amountLabel(draft: RewardDraft) {
  if (draft.calculation === 'PERCENT_OF_PACK') return `Tặng thêm (% ${CREDIT_UNIT} của gói)`
  if (draft.calculation === 'PER_VND') return `Số ${CREDIT_UNIT} mỗi lần`
  return `Số ${CREDIT_UNIT}`
}

/** Create or change a reward campaign. The event comes first; only the fields that event can use are shown. */
export default function RewardCampaignDialog({
  campaign,
  onClose,
  onSaved,
}: {
  campaign: RewardCampaign | null
  onClose: () => void
  onSaved: () => void
}) {
  const [draft, setDraft] = useState(() => draftOf(campaign))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof RewardDraft>(key: K, value: RewardDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const purchase = isPurchase(draft.trigger)
  const triggerLocked = Boolean(campaign && campaign.grantedCount > 0)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = inputOf(draft)
    if (typeof input === 'string') {
      setError(input)
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (campaign) await rewardCampaignService.update(campaign.id, input)
      else await rewardCampaignService.create(input)
      onSaved()
    } catch (e) {
      setError(crudError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      dismissable={!busy}
      title={campaign ? 'Sửa chương trình thưởng' : 'Thêm chương trình thưởng'}
      onSubmit={(event) => void submit(event)}
      footer={
        <>
          <Button appearance="outline" type="button" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? 'Đang lưu...' : 'Lưu'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label="Tên chương trình" required>
          <input
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            required
            maxLength={200}
            className={fieldControlClass}
            placeholder="Ví dụ: Mua khóa đầu tiên"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
          <Field label="Sự kiện" hint={triggerLocked ? 'Đã phát thưởng nên không đổi sự kiện được.' : undefined}>
            <SelectField
              ariaLabel="Sự kiện"
              options={TRIGGERS}
              value={draft.trigger}
              disabled={triggerLocked}
              onChange={(value) => setDraft((d) => withTrigger(d, value as RewardTrigger))}
            />
          </Field>
          <Field label="Cách tính">
            <SelectField
              ariaLabel="Cách tính"
              options={CALCULATIONS_FOR[draft.trigger].map((id) => ({ id, label: CALCULATION_LABELS[id] }))}
              value={draft.calculation}
              onChange={(value) => set('calculation', value as RewardDraft['calculation'])}
            />
          </Field>
          <Field label={amountLabel(draft)} required>
            <input
              type="number"
              value={draft.amount}
              onChange={(e) => set('amount', e.target.value)}
              required
              min={1}
              max={draft.calculation === 'PERCENT_OF_PACK' ? 100 : 1000000}
              step={1}
              className={fieldControlClass}
              placeholder="Ví dụ: 50"
            />
          </Field>
          {draft.calculation === 'PER_VND' && (
            <Field label="Cho mỗi (VNĐ đã trả)" required>
              <input
                type="number"
                value={draft.perVnd}
                onChange={(e) => set('perVnd', e.target.value)}
                required
                min={1000}
                step={1000}
                className={fieldControlClass}
                placeholder="Ví dụ: 10000"
              />
            </Field>
          )}
          {purchase && (
            <Field label="Mỗi học viên nhận">
              <SelectField
                ariaLabel="Mỗi học viên nhận"
                options={LIMITS}
                value={draft.limit}
                onChange={(value) => set('limit', value as RewardLimit)}
              />
            </Field>
          )}
          {purchase && (
            <Field label="Đơn tối thiểu (VNĐ)">
              <input
                type="number"
                value={draft.minOrderAmount}
                onChange={(e) => set('minOrderAmount', e.target.value)}
                min={0}
                step={1000}
                className={fieldControlClass}
                placeholder="Không giới hạn"
              />
            </Field>
          )}
          <Field label={`Hạn dùng ${CREDIT_UNIT} thưởng (ngày)`} required>
            <input
              type="number"
              value={draft.validDays}
              onChange={(e) => set('validDays', e.target.value)}
              required
              min={1}
              max={3650}
              className={fieldControlClass}
              placeholder="Ví dụ: 90"
            />
          </Field>
          <Field label={`Ngân sách (tổng ${CREDIT_UNIT})`} hint={purchase ? undefined : 'Nên đặt để tránh tạo tài khoản ảo lấy thưởng.'}>
            <input
              type="number"
              value={draft.budget}
              onChange={(e) => set('budget', e.target.value)}
              min={1}
              className={fieldControlClass}
              placeholder="Không giới hạn"
            />
          </Field>
          <DateTimeField label="Bắt đầu" value={draft.startsAt} onChange={(value) => set('startsAt', value)} disabled={busy} />
          <DateTimeField label="Kết thúc" value={draft.endsAt} onChange={(value) => set('endsAt', value)} disabled={busy} />
        </div>
        <label className="flex items-center gap-3 text-sm font-medium text-text-primary">
          <Switch checked={draft.active} onCheckedChange={(active) => set('active', active)} aria-label="Đang bật" />
          Đang bật
        </label>
      </div>
    </ConsoleDialog>
  )
}
