import type { ColumnDef } from '@tanstack/react-table'
import type { ManagerKpiTeacher } from '../../../services/liveQuotaService'

function percent(rate: number | null) {
  return rate === null || rate === undefined ? '—' : `${Math.round(rate * 100)}%`
}

const numberColumn = (
  id: keyof ManagerKpiTeacher,
  header: string,
  className?: string
): ColumnDef<ManagerKpiTeacher> => ({
  id,
  header,
  accessorFn: (row) => row[id] as number,
  cell: ({ getValue }) => <span className="tabular-nums">{getValue<number>()}</span>,
  meta: className ? { className } : undefined,
})

export function liveKpiColumns(): ColumnDef<ManagerKpiTeacher>[] {
  return [
    {
      id: 'name',
      header: 'Giảng viên',
      accessorFn: (row) => row.name,
      cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span>,
      meta: { className: 'w-1/4' },
    },
    numberColumn('target', 'Chỉ tiêu'),
    numberColumn('scheduled', 'Đã xếp'),
    numberColumn('qualified', 'Đạt'),
    numberColumn('absent', 'Vắng'),
    numberColumn('lateCancels', 'Hủy sát giờ'),
    {
      id: 'helpfulRate',
      header: 'Hữu ích',
      accessorFn: (row) => row.helpfulRate,
      cell: ({ row }) => <span className="tabular-nums">{percent(row.original.helpfulRate)}</span>,
    },
    numberColumn('pendingMakeups', 'Buổi bù chờ'),
  ]
}
