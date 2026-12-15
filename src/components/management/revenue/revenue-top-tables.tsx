import { useMemo } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Card from '../../console/card'
import DataTable from '../../console/data-table'
import { CREDIT_UNIT } from '../../../lib/credits'
import { formatVnd } from '../crud/crud-format'
import type { RevenueTopCourse, RevenueTopPack } from '../../../services/revenueService'

interface Props {
  topCourses: RevenueTopCourse[]
  topPacks: RevenueTopPack[]
}

export default function RevenueTopTables({ topCourses, topPacks }: Props) {
  const courseColumns = useMemo<ColumnDef<RevenueTopCourse>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Khóa học',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block max-w-72 truncate font-medium text-text-primary">{row.original.title}</span>
        ),
      },
      {
        accessorKey: 'unitsSold',
        header: 'Số lượng',
        enableSorting: false,
        meta: { className: 'w-24 text-right' },
        cell: ({ row }) => row.original.unitsSold.toLocaleString('vi-VN'),
      },
      {
        accessorKey: 'revenue',
        header: 'Doanh thu',
        enableSorting: false,
        meta: { className: 'w-36 text-right' },
        cell: ({ row }) => <span className="whitespace-nowrap">{formatVnd(row.original.revenue)}</span>,
      },
    ],
    []
  )
  const packColumns = useMemo<ColumnDef<RevenueTopPack>[]>(
    () => [
      {
        accessorKey: 'name',
        header: `Gói ${CREDIT_UNIT}`,
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block max-w-64 truncate font-medium text-text-primary">{row.original.name}</span>
        ),
      },
      {
        accessorKey: 'unitsSold',
        header: 'Số lượng',
        enableSorting: false,
        meta: { className: 'w-24 text-right' },
        cell: ({ row }) => row.original.unitsSold.toLocaleString('vi-VN'),
      },
      {
        accessorKey: 'stars',
        header: CREDIT_UNIT,
        enableSorting: false,
        meta: { className: 'w-24 text-right' },
        cell: ({ row }) => row.original.stars.toLocaleString('vi-VN'),
      },
      {
        accessorKey: 'revenue',
        header: 'Doanh thu',
        enableSorting: false,
        meta: { className: 'w-36 text-right' },
        cell: ({ row }) => <span className="whitespace-nowrap">{formatVnd(row.original.revenue)}</span>,
      },
    ],
    []
  )

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {/* Each title sits above its table, outside the table's card. */}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-text-primary">Khóa học bán chạy</h2>
        <Card padding="none" className="overflow-hidden">
          <DataTable
            columns={courseColumns}
            data={topCourses}
            getRowKey={(row) => row.title}
            emptyMessage="Chưa có khóa học nào được mua trong khoảng này."
          />
        </Card>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-text-primary">Gói {CREDIT_UNIT} bán chạy</h2>
        <Card padding="none" className="overflow-hidden">
          <DataTable
            columns={packColumns}
            data={topPacks}
            getRowKey={(row) => row.name}
            emptyMessage={`Chưa có gói ${CREDIT_UNIT} nào được mua trong khoảng này.`}
          />
        </Card>
      </section>
    </div>
  )
}