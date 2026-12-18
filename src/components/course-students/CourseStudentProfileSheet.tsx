import { useScheduleResource } from '../../hooks/useScheduleResource'
import { getCourseStudentProfile, type CourseStudent, type CourseStudentScope } from '../../services/courseStudentService'
import ConsoleDialog from '../console/dialog'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import CourseStudentProgress from './CourseStudentProgress'
import TeacherStudentProfileDialog from './TeacherStudentProfileDialog'

/** One student's learning profile in a course, in a pop-up over the course's student list. */
export default function CourseStudentProfileSheet({
  scope,
  courseId,
  student,
  onClose,
}: {
  scope: CourseStudentScope
  courseId: string
  student: CourseStudent | null
  onClose: () => void
}) {
  const resource = useScheduleResource(
    student ? `${scope}:course-student:${courseId}:${student.studentId}` : null,
    () => getCourseStudentProfile(scope, courseId, student?.studentId ?? '')
  )
  // Rows of a student closed and reopened stay until the new response arrives; never show another student's.
  const profile = resource.data?.studentId === student?.studentId ? resource.data : null

  if (scope === 'teacher') {
    return <TeacherStudentProfileDialog student={student} courseId={courseId} profile={profile} resource={resource} onClose={onClose} />
  }

  return (
    <ConsoleDialog open={!!student} onClose={onClose} title="Hồ sơ học tập" maxWidth={640}>
      <ScheduleResourceState
        skeleton="detail"
        status={profile ? 'ready' : resource.status === 'ready' ? 'loading' : resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
      >
        {profile && <CourseStudentProgress profile={profile} showIdentity />}
      </ScheduleResourceState>
    </ConsoleDialog>
  )
}
