import { useState } from 'react'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import DataTable from '../../console/data-table'
import SettingsTableFrame from '../ai-settings/SettingsTableFrame'
import { cn } from '../../../lib/cn'
import { useSePaySettings } from '../../../hooks/useSePaySettings'
import { serviceColumns } from './serviceColumns'
import SePaySettingsSkeleton from './SePaySettingsSkeleton'
import { API_BASE_URL } from '../../../lib/api'

const rows = [{ id: 'SePay' }]
export default function SePaySettingsScreen() {
  const s = useSePaySettings()
  const [open, setOpen] = useState(false)
  const success = s.result?.ok === true
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Thanh toán SePay" />
      {s.loading ? (
        <SePaySettingsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          <SettingsTableFrame>
            <DataTable
              columns={serviceColumns({
                name: 'SePay',
                open,
                toggle: () => { if (open) s.reset(); setOpen(!open) },
                summary: [
                  ['Ngân hàng', s.saved.bankCode],
                  ['Tài khoản', s.saved.accountNumber],
                ],
                result: s.result ? success : null,
                busy: s.busy,
                enabled: s.saved.enabled,
                setEnabled: (v) => s.update('enabled', v),
              })}
              data={rows}
              getRowKey={(r) => r.id}
              getRowClassName={() =>
                s.result && !success
                  ? 'bg-danger-soft'
                  : open
                    ? 'bg-background-gray-primary'
                    : undefined
              }
              renderExpanded={() =>
                open ? (
                  <section
                    aria-label="Thanh toán SePay"
                    className="flex flex-col gap-4 border-t border-card-border bg-background-gray-secondary/40 px-5 py-4"
                  >
                    {!s.settings?.encryptionAvailable && (
                      <Notice tone="warning">Máy chủ chưa có khóa mã hóa cấu hình.</Notice>
                    )}
                    <p className="text-sm text-text-secondary">
                      Nguồn: {s.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
                    </p>

                    <label className="flex items-center gap-2"><input type="checkbox" checked={s.form.enabled} disabled={s.busy} onChange={(e) => s.update('enabled', e.target.checked)} /> Bật dịch vụ</label>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Field label="Mã ngân hàng">
                        <input
                          className={cn(
                            fieldControlClass,
                            s.form.bankCode === s.saved.bankCode && 'text-text-tertiary'
                          )}
                          value={s.form.bankCode}
                          disabled={s.busy}
                          onChange={(e) => s.update('bankCode', e.target.value)}
                          placeholder="Nhập mã ngân hàng"
                        />
                      </Field>
                      <Field label="Số tài khoản">
                        <input
                          className={cn(
                            fieldControlClass,
                            s.form.accountNumber === s.saved.accountNumber && 'text-text-tertiary'
                          )}
                          value={s.form.accountNumber}
                          disabled={s.busy}
                          onChange={(e) => s.update('accountNumber', e.target.value)}
                          placeholder="Nhập số tài khoản"
                        />
                      </Field>
                      <Field label="Tên chủ tài khoản">
                        <input
                          className={cn(
                            fieldControlClass,
                            s.form.accountName === s.saved.accountName && 'text-text-tertiary'
                          )}
                          value={s.form.accountName}
                          disabled={s.busy}
                          onChange={(e) => s.update('accountName', e.target.value)}
                          placeholder="Nhập tên chủ tài khoản"
                        />
                      </Field>
                      <Field label="Khóa webhook">
                        <input
                          type="password"
                          autoComplete="off"
                          className={cn(
                            fieldControlClass,
                            s.form.webhookSecret === s.saved.webhookSecret && 'text-text-tertiary'
                          )}
                          placeholder={s.settings?.maskedWebhookSecret}
                          value={s.form.webhookSecret}
                          disabled={s.busy}
                          onChange={(e) => s.update('webhookSecret', e.target.value)}
                        />
                      </Field>
                      <Field label="Thời hạn webhook (giây)">
                        <input
                          type="number"
                          min={1}
                          max={900}
                          className={cn(
                            fieldControlClass,
                            s.form.webhookMaxAgeSeconds === s.saved.webhookMaxAgeSeconds &&
                              'text-text-tertiary'
                          )}
                          value={s.form.webhookMaxAgeSeconds}
                          disabled={s.busy}
                          onChange={(e) => s.update('webhookMaxAgeSeconds', Number(e.target.value))}
                          placeholder="Ví dụ: 300"
                        />
                      </Field>
                      <Field label="Thời hạn thanh toán (phút)">
                        <input
                          type="number"
                          min={1}
                          max={1440}
                          className={cn(
                            fieldControlClass,
                            s.form.paymentExpireMinutes === s.saved.paymentExpireMinutes &&
                              'text-text-tertiary'
                          )}
                          value={s.form.paymentExpireMinutes}
                          disabled={s.busy}
                          onChange={(e) => s.update('paymentExpireMinutes', Number(e.target.value))}
                          placeholder="Ví dụ: 15"
                        />
                      </Field>
                      <Field label="URL webhook">
                        <input
                          readOnly
                          className={fieldControlClass}
                          value={`${API_BASE_URL}/api/v1/payments/webhook/sepay`}
                          placeholder="https://..."
                        />
                      </Field>
                    </div>
                    <p className="text-sm text-text-secondary">
                      Kiểm tra chỉ xác thực cấu hình tại chỗ, không gọi SePay.
                    </p>
                    {s.result && !success && <Notice tone="danger">{s.result.message}</Notice>}
                    <div className="flex flex-wrap justify-end gap-3">
                      <Button
                        variant={s.result ? (success ? 'success' : 'danger') : 'primary'}
                        appearance={success ? 'fill' : 'outline'}
                        disabled={s.busy}
                        onClick={() => void s.test()}
                      >
                        {success ? s.result?.message : 'Kiểm tra'}
                      </Button>
                      <Button disabled={s.busy} onClick={() => void s.save()}>
                        Lưu
                      </Button>
                    </div>
                  </section>
                ) : null
              }
            />
          </SettingsTableFrame>
        </div>
      )}
    </section>
  )
}
