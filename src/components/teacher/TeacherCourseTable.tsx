import type { ColumnDef } from '@tanstack/react-table'
import DataTable from '../console/data-table'
import Status from '../console/status'
import CourseCover from '../management/crud/course-cover'
import { COURSE_STATUS_LABELS, COURSE_STATUS_TONES, courseKindName } from '../management/crud/course-labels'
import { Skeleton } from '../tailgrids/core/skeleton'
import type { CourseAdmin } from '../../services/courseAdminService'

interface Props {
  courses: CourseAdmin[]
  loading: boolean
  onOpen: (course: CourseAdmin) => void
}

const SKELETON_CELLS = [
  <div className="flex items-center gap-3">
    <Skeleton className="aspect-video w-20 shrink-0 rounded-lg" />
    <div className="grid gap-2">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="h-3 w-20" />
    </div>
  </div>,
  <Skeleton className="h-6 w-24 rounded-full" />,
  <Skeleton className="h-4 w-8" />,
  <Skeleton className="h-4 w-24" />,
]

export default function TeacherCourseTable({ courses, loading, onOpen }: Props) {
  const columns: ColumnDef<CourseAdmin>[] = [
    {
      id: 'course',
      header: 'Khóa học',
      meta: { className: 'min-w-64' },
      cell: ({ row: { original: course } }) => (
        <button
          type="button"
          className="flex cursor-pointer items-center gap-3 text-left"
          onClick={(event) => {
            event.stopPropagation()
            onOpen(course)
          }}
        >
          <span aria-hidden="true" className="shrink-0">
            <CourseCover imageUrl={course.imageUrl} title={course.title} categoryName={course.categoryName} className="w-20" />
          </span>
          <span>
            <span className="block font-medium text-text-primary">{course.title}</span>
            <span className="mt-0.5 block text-xs text-text-tertiary">{courseKindName(course)}</span>
          </span>
        </button>
      ),
    },
    {
      id: 'status',
      header: 'Trạng thái',
      meta: { className: 'w-36 whitespace-nowrap' },
      cell: ({ row: { original: { status } } }) => (
        <Status tone={COURSE_STATUS_TONES[status]}>{COURSE_STATUS_LABELS[status]}</Status>
      ),
    },
    {
      id: 'students',
      header: 'Học viên',
      meta: { className: 'w-28 tabular-nums' },
      cell: ({ row }) => row.original.studentCount?.toLocaleString('vi-VN') ?? '—',
    },
    {
      id: 'role',
      header: 'Vai trò',
      meta: { className: 'w-44 whitespace-nowrap' },
      cell: ({ row: { original: { primaryInstructor } } }) =>
        primaryInstructor == null ? '—' : primaryInstructor ? 'Giáo viên chính' : 'Giáo viên',
    },
  ]

  return (
    <section className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      {loading && <span role="status" className="sr-only">Đang tải khóa học</span>}
      <DataTable
        columns={columns}
        data={courses}
        getRowKey={(course) => course.id}
        onRowClick={onOpen}
        emptyMessage="Chưa có khóa học nào."
        skeletonCells={loading ? SKELETON_CELLS : undefined}
      />
    </section>
  )
}
