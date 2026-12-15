import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import Status from '../../console/status'
import { formatDdMmYyyy } from '../../../lib/liveScheduleFormat'
import type { LiveQuota } from '../../../services/liveQuotaService'

interface Options {
  readOnly: boolean
  busy: boolean
  onEdit: (quota: LiveQuota) => void
  onToggleActive: (quota: LiveQuota) => void
}

export function liveQuotaColumns({ readOnly, busy, onEdit, onToggleActive }: Options): ColumnDef<LiveQuota>[] {
  return [
    {
      id: 'subject',
      header: 'Khóa học · giai đoạn · môn',
      cell: ({ row }) => (
        <span className="flex flex-col gap-0.5">
          <span className="font-medium">{row.original.courseTitle}</span>
          <span className="text-sm text-text-tertiary">
            {row.original.phaseName} · {row.original.subjectName}
          </span>
        </span>
      ),
      meta: { className: 'w-1/4' },
    },
    {
      id: 'window',
      header: 'Thời hạn',
      cell: ({ row }) => row.original.endsOn ? (
        <span className="flex flex-col whitespace-nowrap tabular-nums">
          <span>{formatDdMmYyyy(row.original.startsOn)}</span>
          <span>đến {formatDdMmYyyy(row.original.endsOn)}</span>
        </span>
      ) : 'Không giới hạn',
    },
    {
      id: 'teachers',
      header: 'Giảng viên',
      cell: ({ row }) => (
        <span className="flex flex-col gap-0.5">
          {row.original.teachers.map((teacher) => (
            <span key={teacher.teacherId}>
              {teacher.name} · {teacher.weeklySessions} buổi/tuần
            </span>
          ))}
        </span>
      ),
      meta: { className: 'w-1/4' },
    },
    {
      id: 'thisWeek',
      header: 'Tuần này',
      cell: ({ row }) => (
        <span className="flex flex-col gap-0.5">
          <span className="tabular-nums">
            {row.original.thisWeek.scheduled} / {row.original.weeklyTotal} buổi
          </span>
          <span className="text-sm text-text-tertiary">Đạt {row.original.thisWeek.qualified}</span>
        </span>
      ),
    },
    {
      id: 'nextWeek',
      header: 'Tuần tới',
      cell: ({ row }) => <span className="tabular-nums">{row.original.nextWeek.scheduled} buổi</span>,
    },
    {
      id: 'active',
      header: 'Trạng thái',
      cell: ({ row }) =>
        row.original.active ? <Status tone="success">Đang áp dụng</Status> : <Status tone="neutral">Tạm dừng</Status>,
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) =>
        readOnly ? null : (
          <span className="flex flex-wrap justify-end gap-2">
            <Button size="sm" appearance="outline" disabled={busy} onClick={() => onEdit(row.original)}>
              Sửa
            </Button>
            <Button size="sm" appearance="outline" disabled={busy} onClick={() => onToggleActive(row.original)}>
              {row.original.active ? 'Tạm dừng' : 'Bật lại'}
            </Button>
          </span>
        ),
      meta: { className: 'text-right' },
    },
  ]
}
