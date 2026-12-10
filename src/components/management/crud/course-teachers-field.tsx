import { useState } from 'react'
import Button from '../../console/button'
import Status from '../../console/status'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import ChatFilterTabs from '../../console/chat/chat-filter-tabs'
import { Search } from '../../console/icons'
import { fieldControlClass } from '../../console/form-field'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import {
  getCourseTeacherChoices,
  type CourseTeacherChoice,
} from '../../../services/courseAdminService'
import CourseTeacherCard from './course-teacher-card'

/** A teacher picked for the course; the first picked is the main one until another is marked. */
export interface PickedTeacher {
  id: string
  primary: boolean
}

const fold = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase()

/**
 * The course's teachers as cards, and the active teachers to add: for a course on one subject only
 * those who teach it, unless "Tất cả" is chosen. Nothing is saved here: the page saves the list with the course.
 */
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
  const choices = useScheduleResource('course-teacher-choices', getCourseTeacherChoices)
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<'subject' | 'all'>('subject')
  // A roadmap or a course on several subjects has no subject to narrow by.
  const bySubject = !!subjectId && scope === 'subject'
  const all = choices.data ?? []
  const byId = new Map(all.map((teacher) => [teacher.id, teacher]))
  const teachesSubject = (teacher: CourseTeacherChoice) =>
    !!subjectId && teacher.subjects.some((subject) => subject.id === subjectId)
  const wanted = fold(query.trim())
  const free = all.filter((teacher) => !value.some((picked) => picked.id === teacher.id))
  const ofSubject = free.filter(teachesSubject)
  const candidates = (bySubject ? ofSubject : free)
    .filter(
      (teacher) =>
        !wanted ||
        fold(teacher.name).includes(wanted) ||
        fold(teacher.email).includes(wanted) ||
        teacher.subjects.some((subject) => fold(subject.name).includes(wanted))
    )
    .sort((a, b) => Number(teachesSubject(b)) - Number(teachesSubject(a)))

  const add = (id: string) => onChange([...value, { id, primary: value.length === 0 }])
  const remove = (id: string) => {
    const rest = value.filter((picked) => picked.id !== id)
    // Someone must stay the main teacher while any teacher is left.
    if (rest.length && !rest.some((picked) => picked.primary))
      rest[0] = { ...rest[0], primary: true }
    onChange(rest)
  }
  const makePrimary = (id: string) =>
    onChange(value.map((picked) => ({ ...picked, primary: picked.id === id })))

  return (
    <ScheduleResourceState
      skeleton="table"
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
            <ul className="grid gap-3 md:grid-cols-2">
              {value.map((picked) => {
                const teacher = byId.get(picked.id)
                if (!teacher) return null
                return (
                  <CourseTeacherCard
                    key={picked.id}
                    teacher={teacher}
                    highlight={picked.primary}
                    badge={picked.primary && <Status tone="info">Giáo viên chính</Status>}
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
          {candidates.length === 0 ? (
            <p className="text-sm text-text-tertiary">
              {all.length === 0
                ? 'Chưa có giáo viên đang hoạt động.'
                : bySubject && ofSubject.length === 0 && all.some(teachesSubject)
                  ? `Đã thêm hết giáo viên dạy ${subjectName ?? 'môn này'}.`
                  : bySubject && ofSubject.length === 0
                    ? `Chưa có giáo viên nào được gán dạy ${subjectName ?? 'môn này'}. Gán ở Người dùng → giáo viên → Môn phụ trách, hoặc chọn “Tất cả”.`
                    : 'Không có giáo viên nào khác khớp.'}
            </p>
          ) : (
            <ul className="grid max-h-80 gap-3 overflow-y-auto md:grid-cols-2">
              {candidates.map((teacher) => (
                <CourseTeacherCard
                  key={teacher.id}
                  teacher={teacher}
                  badge={
                    !bySubject &&
                    teachesSubject(teacher) && <Status tone="success">Cùng môn</Status>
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
          )}
        </div>
      </div>
    </ScheduleResourceState>
  )
}
