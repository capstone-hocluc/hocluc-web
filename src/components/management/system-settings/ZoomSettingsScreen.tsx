import { useState } from 'react'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import DataTable from '../../console/data-table'
import SettingsTableFrame from '../ai-settings/SettingsTableFrame'
import { cn } from '../../../lib/cn'
import { useZoomSettings } from '../../../hooks/useZoomSettings'
import { serviceColumns } from './serviceColumns'
import ZoomSettingsSkeleton from './ZoomSettingsSkeleton'

import { zoomFields } from './zoomFields'
const rows = [{ id: 'Zoom' }]
export default function ZoomSettingsScreen() {
  const s = useZoomSettings()
  const [open, setOpen] = useState(false)
  const success = s.result?.status === 'valid'
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Zoom" />
      {s.loading ? (
        <ZoomSettingsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          <SettingsTableFrame>
            <DataTable
              columns={serviceColumns({
                name: 'Zoom',
                open,
                toggle: () => { if (open) s.reset(); setOpen(!open) },
                summary: [
                  ['OAuth client ID', s.saved.oauthClientId],
                  ['SDK key', s.saved.sdkKey],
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
                    aria-label="Zoom"
                    className="flex flex-col gap-4 border-t border-card-border bg-background-gray-secondary/40 px-5 py-4"
                  >
                    {!s.settings?.encryptionAvailable && (
                      <Notice tone="warning">Máy chủ chưa có khóa mã hóa cấu hình.</Notice>
                    )}
                    <Notice tone="warning">
                      Đổi ứng dụng OAuth sẽ yêu cầu giáo viên kết nối lại Zoom.
                    </Notice>
                    <p className="text-sm text-text-secondary">
                      Nguồn: {s.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
                    </p>

                    <label className="flex items-center gap-2"><input type="checkbox" checked={s.form.enabled} disabled={s.busy} onChange={(e) => s.update('enabled', e.target.checked)} /> Bật dịch vụ</label>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {zoomFields.map((field) => (
                        <Field key={field.key} label={field.label}>
                          <input
                            type={field.secret ? 'password' : 'text'}
                            autoComplete={field.secret ? 'off' : undefined}
                            className={cn(
                              fieldControlClass,
                              !field.secret &&
                                s.form[field.key] === s.saved[field.key] &&
                                'text-text-tertiary'
                            )}
                            placeholder={field.secret ? s.settings?.secrets[field.key] : undefined}
                            value={s.form[field.key]}
                            disabled={s.busy}
                            onChange={(e) => s.update(field.key, e.target.value)}
                          />
                        </Field>
                      ))}
                    </div>
                    <p className="text-sm text-text-secondary">
                      Quyền OAuth: user:read:user, user:read:zak, meeting:write:meeting,
                      meeting:read:meeting, meeting:update:meeting, meeting:delete:meeting,
                      meeting:update:status, meeting:write:registrant,
                      meeting:update:registrant_status, cloud_recording:read:list_recording_files.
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
