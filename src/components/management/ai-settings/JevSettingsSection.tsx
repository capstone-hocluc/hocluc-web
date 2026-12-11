import { useState } from 'react'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import { useJevSettings } from '../../../hooks/useJevSettings'
import { useJevUsage } from '../../../hooks/useJevUsage'
import { jevColumns, type JevRow } from './jevColumns'
import JevPanel from './JevPanel'
import JevSettingsSkeleton from './JevSettingsSkeleton'
import SettingsTableFrame from './SettingsTableFrame'

const rows: JevRow[] = [{ id: 'jev' }]

/** The labelling service as a one-row table, laid out like the system AI providers. */
export default function JevSettingsSection() {
  const state = useJevSettings()
  const usage = useJevUsage()
  // One row only, so its settings start open.
  const [open, setOpen] = useState(false)
  if (state.loading || usage.loading) return <JevSettingsSkeleton />
  return (
    <div className="flex flex-col gap-4">
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
      {!state.available && (
        <Notice tone="warning">
          Máy chủ chưa có khóa mã hóa cho cấu hình AI. Không thể lưu khóa mới.
        </Notice>
      )}
      <SettingsTableFrame>
        <DataTable
          columns={jevColumns(state, usage.status, open, () => setOpen((current) => !current))}
          data={rows}
          getRowKey={(row) => row.id}
          getRowClassName={() =>
            state.result && !state.result.ok
              ? 'bg-danger-soft'
              : open
                ? 'bg-background-gray-primary'
                : undefined
          }
          renderExpanded={() => (open ? <JevPanel state={state} usage={usage} /> : null)}
        />
      </SettingsTableFrame>
    </div>
  )
}
