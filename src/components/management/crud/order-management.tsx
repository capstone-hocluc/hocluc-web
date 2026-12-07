import DateRangeField from '../../console/date-range-field'
import { useMemo, useState, type ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import DataTable from '../../console/data-table'
import PageHeading from '../../console/page-heading'
import { FilterGroup, FilterSelect, FilterToolbar, SearchInput } from '../../console/filter-toolbar'
import Status from '../../console/status'
import Notice from '../../console/notice'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { Eye } from '../../console/icons'
import { IconAction, RowActions } from '../../console/icon-action'
import { Pagination } from '../../tailgrids/core/pagination'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getAdminCourses } from '../../../services/courseAdminService'
import {
  getAdminOrders,
  ORDER_STATUSES,
  type OrderAdmin,
  type OrderQuery,
} from '../../../services/orderAdminService'
import { EMPTY, formatDateTime, formatVnd } from './crud-format'
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from './order-labels'

import OrderDetailScreen from './order-detail-screen'

const LIST_KEY = 'admin-orders'

export default function OrderManagement({
  readOnly = false,
  canConfirm = false,
  title,
  navigation,
}: {
  readOnly?: boolean
  canConfirm?: boolean
  title: string
  /** Tab row of the page group, shown under the heading. */
  navigation?: ReactNode
}) {
  const [query, setQuery] = useState<OrderQuery>({ page: 0, size: 20 })
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const resource = useScheduleResource(`${LIST_KEY}:${JSON.stringify(query)}`, () =>
    getAdminOrders(query)
  )
  const courses = useScheduleResource(`${LIST_KEY}-courses`, () => getAdminCourses({ size: 100 }))
  const columns = useMemo<ColumnDef<OrderAdmin>[]>(
    () => [
      {
        accessorKey: 'orderCode',
        header: 'Mã đơn',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-36">
            <strong className="block font-medium text-text-primary">{row.original.orderCode}</strong>
            <span className="mt-1 block truncate text-xs text-text-tertiary">
              {row.original.paymentCode ?? 'Chưa tạo mã'}
            </span>
          </div>
        ),
      },
      {
        id: 'student',
        header: 'Học viên',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-44 max-w-64">
            <span className="block truncate font-medium text-text-primary">
              {row.original.studentName ?? row.original.studentEmail}
            </span>
            <span className="mt-1 block truncate text-xs text-text-tertiary">
              {row.original.studentEmail}
            </span>
          </div>
        ),
      },
      {
        id: 'courses',
        header: 'Khóa học',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-40 max-w-72 text-text-tertiary">
            {row.original.items.length
              ? row.original.items.map((item) => (
                  <span key={item.courseId ?? item.creditPackId ?? item.courseTitle} className="block truncate">
                    {item.courseTitle}
                    {item.credits ? ` (${item.credits} Coin)` : ''}
                  </span>
                ))
              : EMPTY}
          </div>
        ),
      },
      {
        id: 'totalAmount',
        header: 'Số tiền',
        cell: ({ row }) => (
          <span className="whitespace-nowrap">{formatVnd(row.original.totalAmount)}</span>
        ),
      },
      {
        id: 'status',
        header: 'Trạng thái',
        cell: ({ row }) => (
          <Status tone={ORDER_STATUS_TONES[row.original.status]}>
            {ORDER_STATUS_LABELS[row.original.status]}
          </Status>
        ),
      },
      {
        id: 'createdAt',
        header: 'Tạo lúc',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span>
        ),
      },
      {
        id: 'actions',
        header: 'Thao tác',
        enableSorting: false,
        meta: { className: 'w-28 text-right' },
        cell: ({ row }) => (
          <RowActions>
            <IconAction label="Chi tiết" icon={Eye} onClick={() => setSelectedId(row.original.id)} />
          </RowActions>
        ),
      },
    ],
    []
  )

  if (selectedId)
    return (
      <OrderDetailScreen
        id={selectedId}
        readOnly={readOnly}
        canConfirm={canConfirm}
        onBack={() => {
          setSelectedId(null)
          resource.reload()
        }}
      />
    )

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title={title} readOnly={readOnly} />
      {navigation}
      <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
        <FilterToolbar className="xl:flex-nowrap">
          <form
            className="w-full sm:max-w-md xl:max-w-none xl:min-w-48 xl:flex-1"
            onSubmit={(event) => {
              event.preventDefault()
              setQuery((old) => ({ ...old, reference: search.trim() || undefined, page: 0 }))
            }}
          >
            <SearchInput
              ariaLabel="Tìm mã đơn hoặc mã thanh toán"
              placeholder="Mã đơn, mã thanh toán…"
              maxLength={50}
              value={search}
              onChange={setSearch}
              className="sm:max-w-none"
            />
          </form>
          <FilterGroup className="xl:shrink-0 xl:flex-nowrap">
            <FilterSelect
              ariaLabel="Trạng thái đơn lọc"
              className="sm:w-44"
              value={query.status ?? 'ALL'}
              onChange={(value) =>
                setQuery((old) => ({
                  ...old,
                  status: value === 'ALL' ? undefined : (value as OrderAdmin['status']),
                  page: 0,
                }))
              }
              options={[
                { id: 'ALL', label: 'Tất cả trạng thái' },
                ...ORDER_STATUSES.map((id) => ({ id, label: ORDER_STATUS_LABELS[id] })),
              ]}
            />
            <FilterSelect
              ariaLabel="Khóa học lọc"
              className="sm:w-44"
              value={query.courseId ?? 'ALL'}
              onChange={(value) =>
                setQuery((old) => ({ ...old, courseId: value === 'ALL' ? undefined : value, page: 0 }))
              }
              disabled={courses.status !== 'ready'}
              options={[
                { id: 'ALL', label: 'Tất cả khóa học' },
                ...(courses.data?.content ?? []).map((course) => ({ id: course.id, label: course.title })),
              ]}
            />
            <DateRangeField label="Ngày tạo đơn" hideLabel compact className="w-fit" value={{ from: query.from ?? '', to: query.to ?? '' }} onChange={(range) => setQuery((old) => ({ ...old, from: range.from || undefined, to: range.to || undefined, page: 0 }))} />
          </FilterGroup>
        </FilterToolbar>
        {courses.status === 'error' && (
          <Notice tone="warning" className="mx-4 my-3">
            Không tải được danh sách khóa để lọc.{' '}
            <Button appearance="outline" size="sm" onClick={courses.reload}>
              Thử lại
            </Button>
          </Notice>
        )}
        <ScheduleResourceState skeleton="table" inset
          status={resource.status}
          errorMessage={resource.errorMessage}
          onRetry={resource.reload}
        >
          <DataTable
            columns={columns}
            data={resource.data?.content ?? []}
            getRowKey={(order) => order.id}
            emptyMessage="Chưa có đơn hàng phù hợp."
          />
          <div className="flex flex-col gap-3 border-t border-card-border px-5 py-4">
            <p className="text-sm text-text-tertiary">
              {resource.data?.totalElements ?? 0} đơn hàng
            </p>
            {(resource.data?.totalPages ?? 0) > 1 && (
              <Pagination
                currentPage={(query.page ?? 0) + 1}
                totalPages={resource.data?.totalPages ?? 1}
                onPageChange={(page) => setQuery((old) => ({ ...old, page: page - 1 }))}
                sideLayout="icon"
              />
            )}
          </div>
        </ScheduleResourceState>
      </section>
    </section>
  )
}
