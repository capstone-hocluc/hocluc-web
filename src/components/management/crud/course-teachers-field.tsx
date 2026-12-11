import Button from '../../console/button'
import Status from '../../console/status'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import ChatFilterTabs from '../../console/chat/chat-filter-tabs'
import { Search } from '../../console/icons'
import { fieldControlClass } from '../../console/form-field'
import { Skeleton } from '../../tailgrids/core/skeleton'
import CourseTeacherCard from './course-teacher-card'
import TeacherListSkeleton from './course-teachers/teacher-list-skeleton'
import {
  useCourseTeacherChoices,
  type PickedTeacher,
} from './course-teachers/use-course-teacher-choices'

export type { PickedTeacher } from './course-teachers/use-course-teacher-choices'

export default function CourseTeachersField({
  subjectId,
  subjectName,
  value,
  onChange,
  disabled,
}: {
  subjectId: string | null
  subjectName: string | null
  value: PickedTeacher[]
  onChange: (teachers: PickedTeacher[]) => void
  disabled?: boolean
}) {
  const {
    choices,
    query,
    setQuery,
    scope,
    setScope,
    bySubject,
    all,
    byId,
    teachesSubject,
    free,
    ofSubject,
    list: { last, loading, scrollRef, sentinelRef },
    candidates,
    add,
    remove,
    makePrimary,
  } = useCourseTeacherChoices(subjectId, value, onChange)

  if (choices.status === 'loading') {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full sm:max-w-md" />
        <TeacherListSkeleton count={6} className="grid gap-x-4 md:grid-cols-2" />
      </div>
    )
  }

  return (
    <ScheduleResourceState
      status={choices.status}
      errorMessage={choices.errorMessage}
      onRetry={choices.reload}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-60 flex-1 sm:max-w-md">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-tertiary"
            />
            <input
              type="search"
              aria-label="Tìm giáo viên"
              placeholder="Tìm theo tên, email hoặc môn"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              disabled={disabled}
              className={`${fieldControlClass} pl-9`}
            />
          </div>
          {subjectId && (
            <ChatFilterTabs
              label="Lọc giáo viên"
              value={scope}
              onChange={(next) => setScope(next === 'all' ? 'all' : 'subject')}
              tabs={[
                { id: 'subject', label: `Dạy ${subjectName ?? 'môn này'} (${ofSubject.length})` },
                { id: 'all', label: `Tất cả (${free.length})` },
              ]}
            />
          )}
        </div>
        {value.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-text-primary">Đã chọn ({value.length})</h3>
            <ul className="grid gap-x-4 md:grid-cols-2">
              {value.map((picked) => {
                const teacher = byId.get(picked.id)
                if (!teacher) return null
                return (
                  <CourseTeacherCard
                    key={picked.id}
                    teacher={teacher}
                    badge={
                      picked.primary && (
                        <Status tone="info" className="text-sm">
                          Giáo viên chính
                        </Status>
                      )
                    }
                  >
                    {!picked.primary && (
                      <Button
                        size="sm"
                        appearance="outline"
                        disabled={disabled}
                        onClick={() => makePrimary(picked.id)}
                      >
                        Đặt làm chính
                      </Button>
                    )}
                    <Button
                      size="sm"
                      appearance="ghost"
                      variant="danger"
                      disabled={disabled}
                      onClick={() => remove(picked.id)}
                    >
                      Gỡ
                    </Button>
                  </CourseTeacherCard>
                )
              })}
            </ul>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-text-primary">Thêm giáo viên</h3>
          {last && candidates.length === 0 ? (
            <p className="text-sm text-text-tertiary">
              {all.length === 0
                ? 'Chưa có giáo viên đang hoạt động.'
                : bySubject && ofSubject.length === 0 && all.some(teachesSubject)
                  ? `Đã thêm hết giáo viên dạy ${subjectName ?? 'môn này'}.`
                  : bySubject && ofSubject.length === 0
                    ? `Chưa có giáo viên nào phụ trách ${subjectName ?? 'môn này'}. Thêm chuyên môn tại Người dùng → giáo viên → Chuyên môn, hoặc chọn “Tất cả”.`
                    : 'Không có giáo viên nào khác khớp.'}
            </p>
          ) : (
            <div
              key={JSON.stringify([subjectId, scope, query.trim()])}
              ref={scrollRef}
              role="region"
              aria-label="Giáo viên có thể thêm"
              tabIndex={0}
              className="max-h-80 overflow-y-auto pr-2"
            >
              <ul className="grid gap-x-4 md:grid-cols-2">
                {candidates.map((teacher) => (
                  <CourseTeacherCard
                    key={teacher.id}
                    teacher={teacher}
                    badge={
                      !bySubject &&
                      teachesSubject(teacher) && (
                        <Status tone="success" className="text-sm">
                          Cùng môn
                        </Status>
                      )
                    }
                  >
                    <Button
                      size="sm"
                      appearance="outline"
                      disabled={disabled}
                      onClick={() => add(teacher.id)}
                    >
                      Thêm
                    </Button>
                  </CourseTeacherCard>
                ))}
              </ul>
              {loading && (
                <TeacherListSkeleton
                  count={candidates.length ? 2 : 6}
                  className="grid gap-x-4 md:grid-cols-2"
                />
              )}
              {!last && !loading && <div ref={sentinelRef} className="h-px" aria-hidden="true" />}
            </div>
          )}
        </div>
      </div>
    </ScheduleResourceState>
  )
}
