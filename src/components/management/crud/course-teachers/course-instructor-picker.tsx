import { getUserName } from '../../../admin/user-labels'
import Button from '../../../console/button'
import { SearchInput } from '../../../console/filter-toolbar'
import Notice from '../../../console/notice'
import type { CourseAdminInstructor } from '../../../../services/courseAdminService'
import CourseTeacherCard from '../course-teacher-card'
import TeacherListSkeleton from './teacher-list-skeleton'
import { useCourseInstructorPicker } from './use-course-instructor-picker'

export default function CourseInstructorPicker({
  instructors,
  busy,
  onAssign,
}: {
  instructors: CourseAdminInstructor[]
  busy: boolean
  onAssign: (teacherId: string) => void
}) {
  const {
    query,
    setQuery,
    available,
    searching,
    loading,
    failed,
    last,
    retry,
    scrollRef,
    sentinelRef,
  } = useCourseInstructorPicker(instructors)

  return (
    <div className="mb-4 flex flex-col gap-3 border-b border-card-border pb-4">
      <SearchInput
        value={query}
        onChange={setQuery}
        ariaLabel="Tìm giảng viên"
        placeholder="Tìm theo tên hoặc email"
      />
      <div
        key={searching ? 'searching' : query.trim()}
        ref={scrollRef}
        role="region"
        aria-label="Giảng viên có thể thêm"
        tabIndex={0}
        className="max-h-80 overflow-y-auto pr-2"
      >
        {!searching && (
          <ul className="divide-y divide-card-border">
            {available.map((teacher) => {
              const name = getUserName(teacher)
              return (
                <CourseTeacherCard
                  key={teacher.id}
                  teacher={{ name, avatarUrl: teacher.avatarUrl }}
                  detail={teacher.email}
                >
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => onAssign(teacher.id)}
                    aria-label={`Thêm ${name}`}
                  >
                    Thêm
                  </Button>
                </CourseTeacherCard>
              )
            })}
          </ul>
        )}
        {(searching || loading) && (
          <TeacherListSkeleton count={searching || available.length === 0 ? 5 : 1} />
        )}
        {!searching && failed && (
          <Notice tone="danger" className="text-sm">
            Không thể tải danh sách giảng viên.
            <Button size="sm" appearance="outline" onClick={retry}>
              Thử lại
            </Button>
          </Notice>
        )}
        {!searching && last && available.length === 0 && (
          <p role="status" className="py-2 text-sm text-text-tertiary">
            Không tìm thấy giảng viên có thể thêm.
          </p>
        )}
        {!searching && !last && !loading && !failed && (
          <div ref={sentinelRef} className="h-px" aria-hidden="true" />
        )}
      </div>
    </div>
  )
}
