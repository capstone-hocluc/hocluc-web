import type { ReactNode } from 'react'
import DataTable from '../../console/data-table'
import PageHeading from '../../console/page-heading'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import Button from '../../console/button'
import DateRangeField from '../../console/date-range-field'
import { FilterGroup, FilterSelect, FilterToolbar } from '../../console/filter-toolbar'
import { useLiveKpi } from '../../../hooks/useLiveKpi'
import { liveKpiColumns } from './live-kpi-columns'
import LiveKpiNextWeekList from './LiveKpiNextWeekList'
import LiveKpiNextWeekSkeleton from './LiveKpiNextWeekSkeleton'
import LiveKpiSkeleton from './LiveKpiSkeleton'

export default function LiveKpiScreen({
  title,
  navigation,
}: {
  title: string
  navigation?: ReactNode
}) {
  const s = useLiveKpi()
  const teachers = s.kpi?.teachers ?? []
  // Nothing is asked for until both ends of the range are picked.
  const rangeReady = Boolean(s.range.from && s.range.to)
  const loading = s.status === 'loading'

  return (
    <section className="flex flex-col gap-5">
      <PageHeading
        title={title}
        action={
          <Button appearance="outline" onClick={s.thisWeek}>
            Tuần này
          </Button>
        }
      />
      {navigation}

      <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
        <FilterToolbar>
          <DateRangeField
            label="Khoảng ngày"
            compact
            value={s.range}
            onChange={s.setRange}
            showSummary
          />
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

        {loading ? (
          <LiveKpiSkeleton />
        ) : rangeReady ? (
          <ScheduleResourceState
            inset
            status={s.status}
            errorMessage={s.errorMessage}
            onRetry={s.reload}
          >
            <DataTable
              columns={liveKpiColumns()}
              data={teachers}
              getRowKey={(row) => row.teacherId}
              emptyMessage="Không có giảng viên nào trong khoảng ngày này."
            />
          </ScheduleResourceState>
        ) : null}
      </section>

      {loading ? (
        <LiveKpiNextWeekSkeleton />
      ) : rangeReady && s.kpi ? (
        <LiveKpiNextWeekList items={s.kpi.nextWeek} />
      ) : null}
    </section>
  )
}
