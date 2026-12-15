import Panel from '../../console/panel'
import Button from '../../console/button'
import Status from '../../console/status'
import type { CourseAdmin } from '../../../services/courseAdminService'
import type { CourseMutation, CourseRemoval } from './course-labels'
import CourseTeacherCard from './course-teacher-card'
import CourseInstructorPicker from './course-teachers/course-instructor-picker'

interface Props {
  course: CourseAdmin
  readOnly: boolean
  busy: boolean
  mutate: CourseMutation
  remove: CourseRemoval
}
export default function CourseInstructorsPanel({ course, readOnly, busy, mutate, remove }: Props) {
  return (
    <Panel title="Giảng viên">
      {!readOnly && (
        <CourseInstructorPicker
          key={course.id}
          instructors={course.instructors}
          busy={busy}
          onAssign={(teacherId) => {
            void mutate(`instructors/${teacherId}`, 'PUT', {
              primaryInstructor: !course.instructors.length,
              displayOrder: course.instructors.length,
            })
          }}
        />
      )}
      {!course.instructors.length ? (
        <p className="text-sm text-text-tertiary">Chưa thêm giảng viên.</p>
      ) : (
        <ul className="divide-y divide-card-border">
          {course.instructors.map((teacher) => (
            <CourseTeacherCard
              key={teacher.id}
              teacher={teacher}
              badge={
                teacher.primaryInstructor && (
                  <Status tone="info" className="text-sm">
                    Giảng viên chính
                  </Status>
                )
              }
            >
              {!readOnly && (
                <>
                  {!teacher.primaryInstructor && (
                    <Button
                      size="sm"
                      appearance="outline"
                      disabled={busy}
                      onClick={() =>
                        void mutate(`instructors/${teacher.instructorId}`, 'PUT', {
                          primaryInstructor: true,
                          displayOrder: teacher.displayOrder,
                        })
                      }
                    >
                      Đặt làm chính
                    </Button>
                  )}
                  <Button
                    size="sm"
                    appearance="ghost"
                    variant="danger"
                    disabled={busy}
                    onClick={() => remove(`instructors/${teacher.instructorId}`, teacher.name)}
                  >
                    Gỡ
                  </Button>
                </>
              )}
            </CourseTeacherCard>
          ))}
        </ul>
      )}
    </Panel>
  )
}
