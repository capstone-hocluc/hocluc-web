import { useState } from 'react'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import DataTable from '../../console/data-table'
import SettingsTableFrame from '../ai-settings/SettingsTableFrame'
import { cn } from '../../../lib/cn'
import { useEmailSettings } from '../../../hooks/useEmailSettings'
import { serviceColumns } from './serviceColumns'
import EmailSettingsSkeleton from './EmailSettingsSkeleton'

const rows = [{ id: 'Email' }]
export default function EmailSettingsScreen() {
  const s = useEmailSettings()
  const [open, setOpen] = useState(false)
  const success = s.result?.ok === true
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Email" />
      {s.loading ? (
        <EmailSettingsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          <SettingsTableFrame>
            <DataTable
              columns={serviceColumns({
                name: 'Email',
                open,
                toggle: () => { if (open) s.reset(); setOpen(!open) },
                summary: [
                  ['Máy chủ SMTP', s.saved.host],
                  ['Cổng', String(s.saved.port)],
                ],
                result: s.result ? success : null,
                busy: s.busy,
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
                    aria-label="Email"
                    className="flex flex-col gap-4 border-t border-card-border bg-background-gray-secondary/40 px-5 py-4"
                  >
                    {!s.settings?.encryptionAvailable && (
                      <Notice tone="warning">Máy chủ chưa có khóa mã hóa cấu hình.</Notice>
                    )}
                    <p className="text-sm text-text-secondary">
                      Nguồn: {s.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Field label="Máy chủ SMTP">
                        <input
                          className={cn(
                            fieldControlClass,
                            s.form.host === s.saved.host && 'text-text-tertiary'
                          )}
                          value={s.form.host}
                          disabled={s.busy}
                          onChange={(e) => s.update('host', e.target.value)}
                          placeholder="Ví dụ: smtp.example.com"
                        />
                      </Field>
                      <Field label="Cổng">
                        <input
                          type="number"
                          min={1}
                          max={65535}
                          className={cn(
                            fieldControlClass,
                            s.form.port === s.saved.port && 'text-text-tertiary'
                          )}
                          value={s.form.port}
                          disabled={s.busy}
                          onChange={(e) => s.update('port', Number(e.target.value))}
                          placeholder="Ví dụ: 587"
                        />
                      </Field>
                      <Field label="Tên đăng nhập">
                        <input
                          className={cn(
                            fieldControlClass,
                            s.form.username === s.saved.username && 'text-text-tertiary'
                          )}
                          value={s.form.username}
                          disabled={s.busy}
                          onChange={(e) => s.update('username', e.target.value)}
                          placeholder="Nhập tên đăng nhập"
                        />
                      </Field>
                      <Field label="Mật khẩu SMTP">
                        <input
                          type="password"
                          autoComplete="off"
                          className={cn(
                            fieldControlClass,
                            s.form.password === s.saved.password && 'text-text-tertiary'
                          )}
                          placeholder={s.settings?.maskedPassword}
                          value={s.form.password}
                          disabled={s.busy}
                          onChange={(e) => s.update('password', e.target.value)}
                        />
                      </Field>
                      <Field label="Email gửi">
                        <input
                          type="email"
                          className={cn(
                            fieldControlClass,
                            s.form.from === s.saved.from && 'text-text-tertiary'
                          )}
                          value={s.form.from}
                          disabled={s.busy}
                          onChange={(e) => s.update('from', e.target.value)}
                          placeholder="ten@email.com"
                        />
                      </Field>
                      <Field label="Tên người gửi">
                        <input
                          className={cn(
                            fieldControlClass,
                            s.form.fromName === s.saved.fromName && 'text-text-tertiary'
                          )}
                          value={s.form.fromName}
                          disabled={s.busy}
                          onChange={(e) => s.update('fromName', e.target.value)}
                          placeholder="Nhập tên người gửi"
                        />
                      </Field>
                    </div>
                    <div className="flex gap-5">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={s.form.tls}
                          disabled={s.busy}
                          onChange={(e) => s.update('tls', e.target.checked)}
                        />{' '}
                        TLS
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={s.form.ssl}
                          disabled={s.busy}
                          onChange={(e) => s.update('ssl', e.target.checked)}
                        />{' '}
                        SSL
                      </label>
                    </div>
                    <p className="text-sm text-text-secondary">
                      Email thử chỉ gửi đến địa chỉ tài khoản của bạn.
                    </p>
                    {s.result && !success && <Notice tone="danger">{s.result.message}</Notice>}
                    <div className="flex flex-wrap justify-end gap-3">
                      <Button
                        variant={s.result ? (success ? 'success' : 'danger') : 'primary'}
                        appearance={success ? 'fill' : 'outline'}
                        disabled={s.busy}
                        onClick={() => void s.test()}
                      >
                        {success ? s.result?.message : 'Gửi email thử'}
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
