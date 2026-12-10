import type { ReactNode } from 'react'
import Button from '../../console/button'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { FilterGroup, FilterSelect, FilterToolbar } from '../../console/filter-toolbar'
import { Plus } from '../../console/icons'
import { useLiveQuotas } from '../../../hooks/useLiveQuotas'
import { liveQuotaColumns } from './live-quota-columns'
import LiveQuotaCreateDialog from './LiveQuotaCreateDialog'
import LiveQuotaEditDialog from './LiveQuotaEditDialog'
import LiveQuotaSkeleton from './LiveQuotaSkeleton'

interface Props {
  title: string
  navigation?: ReactNode
  readOnly: boolean
}

export default function LiveQuotaScreen({ title, navigation, readOnly }: Props) {
  const s = useLiveQuotas()

  return (
    <section className="flex flex-col gap-5">
      <PageHeading
        title={title}
        action={
          readOnly ? undefined : (
            <Button onClick={s.openCreate}>
              <Plus size={18} aria-hidden="true" />
              Tạo chỉ tiêu
            </Button>
          )
        }
      />
      {navigation}

      {s.notice && <Notice tone="info">{s.notice}</Notice>}
      {s.errorMessage && <Notice tone="danger">{s.errorMessage}</Notice>}

      <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
        <FilterToolbar>
          <FilterGroup>
            <FilterSelect
              ariaLabel="Lọc theo khóa học"
              value={s.courseFilter}
              onChange={s.setCourseFilter}
              options={[
                { id: '', label: 'Tất cả khóa học' },
                ...s.courses.map((course) => ({ id: course.id, label: course.title })),
              ]}
            />
          </FilterGroup>
        </FilterToolbar>

        {s.status === 'loading' ? (
          <LiveQuotaSkeleton />
        ) : (
          <ScheduleResourceState inset status={s.status} errorMessage={s.listError} onRetry={s.reload}>
            <DataTable
              columns={liveQuotaColumns({
                readOnly,
                busy: s.busy,
                onEdit: s.openEdit,
                onToggleActive: s.toggleActive,
              })}
              data={s.quotas}
              getRowKey={(row) => row.id}
              emptyMessage="Chưa có chỉ tiêu lớp giải đáp nào."
            />
          </ScheduleResourceState>
        )}
      </section>

      {s.createOpen && (
        <LiveQuotaCreateDialog
          courses={s.courses}
          weeklyCap={s.weeklyCap}
          onClose={s.closeCreate}
          onSaved={s.onSaved}
        />
      )}

      {s.editTarget && (
        <LiveQuotaEditDialog
          quota={s.editTarget}
          weeklyCap={s.weeklyCap}
          onClose={s.closeEdit}
          onSaved={s.onSaved}
        />
      )}
    </section>
  )
}
