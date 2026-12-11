import { useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import { getTeacherCourseStudents, type TeacherCourseStudent } from '../../services/teacherCourseService'
import DataTable from '../console/data-table'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import { Avatar, AvatarFallback, AvatarImage } from '../tailgrids/core/avatar'
import { Pagination } from '../tailgrids/core/pagination'
import { Skeleton } from '../tailgrids/core/skeleton'
import { EMPTY, formatDate } from '../management/crud/crud-format'

const COLUMNS: ColumnDef<TeacherCourseStudent>[] = [
  {
    id: 'student',
    header: 'Học viên',
    meta: { className: 'min-w-52' },
    cell: ({ row: { original: student } }) => (
      <div className="flex items-center gap-3">
        <Avatar size="sm" aria-hidden="true">
          {student.avatarUrl && <AvatarImage src={student.avatarUrl} alt="" />}
          <AvatarFallback>{student.fullName.trim().charAt(0).toLocaleUpperCase('vi-VN') || '?'}</AvatarFallback>
        </Avatar>
        <span className="font-medium">{student.fullName || 'Học viên'}</span>
      </div>
    ),
  },
  {
    id: 'enrolledAt',
    header: 'Ngày ghi danh',
    meta: { className: 'w-44' },
    cell: ({ row }) => formatDate(row.original.enrolledAt),
  },
  {
    id: 'progress',
    header: 'Tiến độ',
    meta: { className: 'w-32 tabular-nums' },
    cell: ({ row: { original: { progressPercentage } } }) =>
      progressPercentage == null ? EMPTY : `${Math.round(progressPercentage)}%`,
  },
]

const SKELETON_CELLS = [
  <div className="flex items-center gap-3">
    <Skeleton className="size-8 shrink-0 rounded-full" />
    <Skeleton className="h-4 w-32" />
  </div>,
  <Skeleton className="h-4 w-20" />,
  <Skeleton className="h-4 w-10" />,
]

export default function TeacherCourseStudents({ courseId }: { courseId: string }) {
  const [page, setPage] = useState(0)
  const resource = useScheduleResource(`${courseId}:${page}`, () => getTeacherCourseStudents(courseId, page))
  const loading = resource.status === 'loading'
  const totalPages = resource.data?.totalPages ?? 0

  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <ScheduleResourceState
        status={loading ? 'ready' : resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
        inset
      >
        {loading && <span role="status" className="sr-only">Đang tải học viên</span>}
        <DataTable
          columns={COLUMNS}
          data={resource.data?.content ?? []}
          getRowKey={(student) => student.studentId}
          emptyMessage="Chưa có học viên."
          skeletonCells={loading ? SKELETON_CELLS : undefined}
        />
        {(totalPages > 1 || page > 0) && (
          <div className="border-t border-card-border px-5 py-4">
            <Pagination
              currentPage={page + 1}
              totalPages={Math.max(totalPages, page + 1)}
              onPageChange={(nextPage) => setPage(nextPage - 1)}
              sideLayout="icon"
            />
          </div>
        )}
      </ScheduleResourceState>
    </section>
  )
}
