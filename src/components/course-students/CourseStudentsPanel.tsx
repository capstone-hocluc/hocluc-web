import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import {
  getCourseStudents,
  type CourseStudent,
  type CourseStudentScope,
} from '../../services/courseStudentService'
import DataTable from '../console/data-table'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import { Avatar, AvatarFallback, AvatarImage } from '../tailgrids/core/avatar'
import { Pagination } from '../tailgrids/core/pagination'
import { Skeleton } from '../tailgrids/core/skeleton'
import { EMPTY, formatDate } from '../management/crud/crud-format'
import CourseStudentProfileSheet from './CourseStudentProfileSheet'

export function StudentName({ fullName, avatarUrl }: Pick<CourseStudent, 'fullName' | 'avatarUrl'>) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar size="sm" aria-hidden="true">
        {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
        <AvatarFallback>{fullName.trim().charAt(0).toLocaleUpperCase('vi-VN') || '?'}</AvatarFallback>
      </Avatar>
      <span className="truncate font-medium">{fullName || 'Học viên'}</span>
    </div>
  )
}

function columns(onOpen: (student: CourseStudent) => void, withEmail: boolean): ColumnDef<CourseStudent>[] {
  return [
    {
      id: 'student',
      header: 'Học viên',
      meta: { className: 'min-w-52' },
      cell: ({ row: { original: student } }) => (
        // A real button so the profile opens from the keyboard too; the whole row is also clickable.
        <button
          type="button"
          aria-label={`Xem hồ sơ học tập của ${student.fullName || 'học viên'}`}
          onClick={(event) => {
            event.stopPropagation()
            onOpen(student)
          }}
          className="-m-1 rounded-md p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-input-primary-focus-border"
        >
          <StudentName fullName={student.fullName} avatarUrl={student.avatarUrl} />
        </button>
      ),
    },
    ...(withEmail
      ? [
          {
            id: 'email',
            header: 'Email',
            meta: { className: 'min-w-48 text-text-secondary' },
            cell: ({ row }) => row.original.email ?? EMPTY,
          } satisfies ColumnDef<CourseStudent>,
        ]
      : []),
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
}

function skeletonCells(withEmail: boolean) {
  return [
    <div className="flex items-center gap-3">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <Skeleton className="h-4 w-32" />
    </div>,
    ...(withEmail ? [<Skeleton className="h-4 w-40" />] : []),
    <Skeleton className="h-4 w-20" />,
    <Skeleton className="h-4 w-10" />,
  ]
}

/** The students of a course; clicking one opens their learning profile in this course. */
export default function CourseStudentsPanel({
  courseId,
  scope,
}: {
  courseId: string
  scope: CourseStudentScope
}) {
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<CourseStudent | null>(null)
  const resource = useScheduleResource(`${scope}:course-students:${courseId}:${page}`, () =>
    getCourseStudents(scope, courseId, page)
  )
  const loading = resource.status === 'loading'
  const totalPages = resource.data?.totalPages ?? 0
  // Teachers never get e-mail addresses; staff see the column.
  const withEmail = scope === 'admin'
  const tableColumns = useMemo(() => columns(setOpen, withEmail), [withEmail])

  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <ScheduleResourceState
        status={loading ? 'ready' : resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
        inset
      >
        {loading && (
          <span role="status" className="sr-only">
            Đang tải học viên
          </span>
        )}
        {resource.data && resource.data.totalElements > 0 && (
          <p className="border-b border-card-border px-5 py-3 text-sm text-text-secondary">
            {resource.data.totalElements} học viên · bấm vào một học viên để xem hồ sơ học tập
          </p>
        )}
        <DataTable<CourseStudent>
          columns={tableColumns}
          data={resource.data?.content ?? []}
          getRowKey={(student) => student.studentId}
          onRowClick={(student) => setOpen(student)}
          emptyMessage="Chưa có học viên."
          skeletonCells={loading ? skeletonCells(withEmail) : undefined}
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
      <CourseStudentProfileSheet
        scope={scope}
        courseId={courseId}
        student={open}
        onClose={() => setOpen(null)}
      />
    </section>
  )
}
