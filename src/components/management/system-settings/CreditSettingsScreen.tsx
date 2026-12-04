import Button from '../../console/button'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import SettingsTableFrame from '../ai-settings/SettingsTableFrame'
import { useCreditSettings } from '../../../hooks/useCreditSettings'
import { creditColumns, rows } from './creditColumns'
import CreditSettingsSkeleton from './CreditSettingsSkeleton'
export default function CreditSettingsScreen() {
  const s = useCreditSettings()
  const columns = creditColumns(s)
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Giá và Coin" />
      {s.loading ? (
        <CreditSettingsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          <p className="text-sm text-text-secondary">
            Giá mới chỉ áp dụng cho lượt giữ hoặc tính phí mới.
          </p>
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
