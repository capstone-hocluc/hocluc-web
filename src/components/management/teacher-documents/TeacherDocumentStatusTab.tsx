import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import EmptyState from '../../console/empty-state'
import { RefreshCw } from '../../console/icons'
import ListCard from '../../console/list-card'
import Notice from '../../console/notice'
import Status from '../../console/status'
import { Avatar, AvatarFallback, AvatarImage } from '../../tailgrids/core/avatar'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { initialsOf } from '../../../lib/liveScheduleFormat'
import { teacherDocumentStatusChip } from '../../../lib/teacher-documents'
import {
  getAdminTeacherDocumentStatuses,
  type TeacherDocumentStatus,
} from '../../../services/teacherDocumentService'
import TeacherDocumentsDetailDialog from './TeacherDocumentsDetailDialog'
import TeacherStatusTableSkeleton from './TeacherStatusTableSkeleton'

export default function TeacherDocumentStatusTab() {
  const resource = useScheduleResource(
    'admin-teacher-document-statuses',
    getAdminTeacherDocumentStatuses
  )
  const [selected, setSelected] = useState<TeacherDocumentStatus | null>(null)

  const columns = useMemo<ColumnDef<TeacherDocumentStatus>[]>(
    () => [
      {
        id: 'teacher',
        header: 'Giáo viên',
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="flex items-center gap-3">
              <Avatar size="sm">
                {item.avatarUrl && <AvatarImage src={item.avatarUrl} alt="" />}
                <AvatarFallback>{initialsOf(item.name || item.email)}</AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  setSelected(item)
                }}
                className="text-left font-medium text-text-primary hover:underline focus-visible:outline-2 focus-visible:outline-brand-500"
              >
                {item.name}
              </button>
            </div>
          )
        },
      },
      {
        id: 'email',
        header: 'Email',
        enableSorting: false,
        cell: ({ row }) => <span className="text-text-secondary">{row.original.email}</span>,
      },
      {
        id: 'status',
        header: 'Trạng thái',
        enableSorting: false,
        meta: { className: 'w-32' },
        cell: ({ row }) => {
          const chip = teacherDocumentStatusChip(row.original)
          return <Status tone={chip.tone}>{chip.label}</Status>
        },
      },
      {
        id: 'missing',
        header: 'Giấy tờ còn thiếu',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.missingTypes.length > 0 ? (
            <span className="text-text-secondary">{row.original.missingTypes.join(', ')}</span>
          ) : (
            <span className="text-text-tertiary">—</span>
          ),
      },
      {
        id: 'count',
        header: 'Số giấy tờ',
        enableSorting: false,
        meta: { className: 'w-28 text-right' },
        cell: ({ row }) => (
          <span className="tabular-nums text-text-primary">{row.original.documentCount}</span>
        ),
      },
    ],
    []
  )

  if (resource.status === 'idle' || resource.status === 'loading') {
    return <TeacherStatusTableSkeleton />
  }

  if (resource.status !== 'ready') {
    return (
      <Notice tone="danger">
        <span>{resource.errorMessage || 'Không tải được danh sách giấy tờ giáo viên.'}</span>
        <Button size="sm" appearance="outline" onClick={resource.reload}>
          <RefreshCw size={14} />
          Thử lại
        </Button>
      </Notice>
    )
  }

  const rows = resource.data ?? []
  if (rows.length === 0) {
    return <EmptyState title="Chưa có giáo viên nào" />
  }

  return (
    <>
      <ListCard
        data={rows}
        columns={columns}
        getRowKey={(row) => row.teacherId}
        searchPlaceholder="Tìm theo tên hoặc email giáo viên..."
        searchText={(row) => `${row.name} ${row.email} ${row.missingTypes.join(' ')}`}
        filter={{
          ariaLabel: 'Lọc theo trạng thái giấy tờ',
          allLabel: 'Tất cả trạng thái',
          options: ['Đủ', 'Còn thiếu'],
          get: (row) => (row.complete ? 'Đủ' : 'Còn thiếu'),
        }}
        emptyMessage="Không tìm thấy giáo viên phù hợp."
        onRowClick={(row) => setSelected(row)}
      />

      {selected && (
        <TeacherDocumentsDetailDialog
          key={selected.teacherId}
          teacher={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}
