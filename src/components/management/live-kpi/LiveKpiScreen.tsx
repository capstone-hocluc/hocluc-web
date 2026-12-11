import { useState, type ReactNode } from 'react'
import DataTable from '../../console/data-table'
import PageHeading from '../../console/page-heading'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { ConsoleTabs, ConsoleTabsContent, ConsoleTabsList, ConsoleTabsTrigger } from '../../console/tabs'
import Card from '../../console/card'
import DateRangeField from '../../console/date-range-field'
import EmptyState from '../../console/empty-state'
import { FilterGroup, FilterSelect, FilterToolbar, SearchInput } from '../../console/filter-toolbar'
import { Skeleton } from '../../tailgrids/core/skeleton'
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
  const [query, setQuery] = useState('')
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
  const term = normalize(query.trim())
  const teachers = (s.kpi?.teachers ?? []).filter((teacher) => normalize(teacher.name).includes(term))
  // Nothing is asked for until both ends of the range are picked.
  const rangeReady = Boolean(s.range.from && s.range.to)
  const loading = s.status === 'loading'

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title={title} />
      {navigation}

      <ConsoleTabs defaultValue="report">
        <ConsoleTabsList aria-label="Báo cáo giảng viên">
          <ConsoleTabsTrigger value="report">KPI giảng viên</ConsoleTabsTrigger>
          <ConsoleTabsTrigger value="next-week">Kế hoạch tuần tới</ConsoleTabsTrigger>
        </ConsoleTabsList>
        <ConsoleTabsContent value="report">
      <Card as="section" padding="none" className="overflow-hidden [&_th]:text-sm!">
        <FilterToolbar>
          <SearchInput value={query} onChange={setQuery} placeholder="Tìm giảng viên…" ariaLabel="Tìm giảng viên trong KPI" />
          <FilterGroup>
            <DateRangeField
              label="Khoảng ngày"
              hideLabel
              compact
              value={s.range}
              onChange={s.setRange}
            />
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
        </FilterToolbar>

        {loading ? (
          <LiveKpiSkeleton />
        ) : rangeReady ? (
          <ScheduleResourceState
            inset
            status={s.status}
            errorMessage={s.errorMessage}
            onRetry={s.reload}
            empty={teachers.length === 0}
            emptyMessage={term ? 'Không tìm thấy giảng viên phù hợp.' : 'Không có giảng viên nào trong khoảng ngày này.'}
          >
            <DataTable
              columns={liveKpiColumns()}
              data={teachers}
              getRowKey={(row) => row.teacherId}
            />
          </ScheduleResourceState>
        ) : (
          <div className="p-4"><EmptyState title="Chọn khoảng ngày để xem KPI." /></div>
        )}
      </Card>
        </ConsoleTabsContent>
        <ConsoleTabsContent value="next-week">
          <p className="text-sm text-text-secondary">Các chỉ tiêu theo khóa học chưa được xếp đủ buổi cho tuần tới. Số liệu này thuộc chỉ tiêu cũ, không phải số buổi live hàng tuần vừa tạo.</p>
      {loading ? (
        <LiveKpiNextWeekSkeleton />
      ) : rangeReady && s.kpi ? (
        <LiveKpiNextWeekList items={s.kpi.nextWeek} />
      ) : null}
        </ConsoleTabsContent>
      </ConsoleTabs>
    </section>
  )
}
