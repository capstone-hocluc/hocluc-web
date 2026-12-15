import type { ReactNode } from 'react'
import Button from '../../console/button'
import Card from '../../console/card'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { FilterGroup, FilterSelect, FilterToolbar } from '../../console/filter-toolbar'
import { Plus } from '../../console/icons'
import { Skeleton } from '../../tailgrids/core/skeleton'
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
  const create = (
    <Button onClick={s.openCreate}>
      <Plus size={18} aria-hidden="true" />
      Tạo chỉ tiêu
    </Button>
  )

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title={title} />
      {navigation}

      {s.notice && <Notice tone="info">{s.notice}</Notice>}
      {s.errorMessage && <Notice tone="danger">{s.errorMessage}</Notice>}

      <Card as="section" padding="none" className="overflow-hidden [&_th]:text-sm!">
        <FilterToolbar>
          <FilterGroup>
            {s.coursesLoading ? (
              <Skeleton className="h-9 w-48 rounded-lg" />
            ) : (
              <FilterSelect
                ariaLabel="Lọc theo khóa học"
                value={s.courseFilter}
                onChange={s.setCourseFilter}
                options={[
                  { id: '', label: 'Tất cả khóa học' },
                  ...s.courses.map((course) => ({ id: course.id, label: course.title })),
                ]}
              />
            )}
          </FilterGroup>
          {!readOnly && (s.status !== 'ready' || s.quotas.length > 0) && create}
        </FilterToolbar>

        {s.status === 'loading' ? (
          <LiveQuotaSkeleton />
        ) : (
          <ScheduleResourceState
            inset
            status={s.status}
            errorMessage={s.listError}
            onRetry={s.reload}
            empty={s.quotas.length === 0}
            emptyMessage="Chưa có chỉ tiêu lớp giải đáp nào."
            emptyAction={readOnly ? undefined : create}
          >
            <DataTable
              columns={liveQuotaColumns({
                readOnly,
                busy: s.busy,
                onEdit: s.openEdit,
                onToggleActive: s.toggleActive,
              })}
              data={s.quotas}
              getRowKey={(row) => row.id}
            />
          </ScheduleResourceState>
        )}
      </Card>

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
