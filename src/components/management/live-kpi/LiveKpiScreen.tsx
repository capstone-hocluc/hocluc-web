import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import Button from '../../console/button'
import DateRangeField from '../../console/date-range-field'
import { FilterGroup, FilterSelect, FilterToolbar } from '../../console/filter-toolbar'
import { useLiveKpi } from '../../../hooks/useLiveKpi'
import { liveKpiColumns } from './live-kpi-columns'
import LiveKpiNextWeekList from './LiveKpiNextWeekList'
import LiveKpiSkeleton from './LiveKpiSkeleton'

export default function LiveKpiScreen() {
  const s = useLiveKpi()
  const teachers = s.kpi?.teachers ?? []

  return (
    <section className="flex flex-col gap-5">
      <PageHeading
        title="KPI giảng viên"
        action={
          <Button appearance="outline" onClick={s.thisWeek}>
            Tuần này
          </Button>
        }
      />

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

        {s.status === 'loading' ? (
          <div className="p-4">
            <LiveKpiSkeleton />
          </div>
        ) : (
          <ScheduleResourceState inset status={s.status} errorMessage={s.errorMessage} onRetry={s.reload}>
            <DataTable
              columns={liveKpiColumns()}
              data={teachers}
              getRowKey={(row) => row.teacherId}
              emptyMessage="Không có giảng viên nào trong khoảng ngày này."
            />
          </ScheduleResourceState>
        )}
      </section>

      {s.status === 'loading' ? null : s.kpi ? (
        <LiveKpiNextWeekList items={s.kpi.nextWeek} />
      ) : (
        <Notice tone="warning">Không tải được các chỉ tiêu còn thiếu của tuần tới.</Notice>
      )}
    </section>
  )
}
