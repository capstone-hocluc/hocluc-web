import Button from '../../console/button'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import SettingsTableFrame from '../ai-settings/SettingsTableFrame'
import { useConfidenceSettings } from '../../../hooks/useConfidenceSettings'
import { confidenceColumns, rows } from './confidenceColumns'
import ConfidenceSettingsSkeleton from './ConfidenceSettingsSkeleton'
export default function ConfidenceSettingsScreen() {
  const s = useConfidenceSettings()
  const columns = confidenceColumns(s)
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Ngưỡng tin cậy AI" />
      {s.loading ? (
        <ConfidenceSettingsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          <SettingsTableFrame>
            <DataTable columns={columns} data={rows} getRowKey={(f) => f.key} />
          </SettingsTableFrame>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-text-tertiary">
              Nguồn: {s.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
            </span>
            <Button className="ml-auto" disabled={s.busy} onClick={() => void s.save()}>
              Lưu
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
