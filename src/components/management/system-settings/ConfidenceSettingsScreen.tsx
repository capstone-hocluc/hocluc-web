import SettingsSearch from './SettingsSearch'
import { matchesSettingsSearch } from './settingsSearchMatch'
import { useMemo, useState } from 'react'
import useStableSettings from './useStableSettings'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import SettingsTableFrame from '../ai-settings/SettingsTableFrame'
import { useConfidenceSettings } from '../../../hooks/useConfidenceSettings'
import { confidenceColumns, rows } from './confidenceColumns'
import ConfidenceSettingsSkeleton from './ConfidenceSettingsSkeleton'
export default function ConfidenceSettingsScreen() {
  const [query, setQuery] = useState('')
  const s = useConfidenceSettings()
  const stable = useStableSettings(s)
  const columns = useMemo(() => confidenceColumns(stable), [stable])
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Ngưỡng tin cậy AI" />
      {s.loading ? (
        <ConfidenceSettingsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          <SettingsSearch value={query} onChange={setQuery} />
          <SettingsTableFrame>
            <DataTable columns={columns} data={rows.filter((row) => matchesSettingsSearch(row.label, query))} emptyMessage="Không tìm thấy cấu hình." getRowKey={(f) => f.key} />
          </SettingsTableFrame>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-text-tertiary">
              Nguồn: {s.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
