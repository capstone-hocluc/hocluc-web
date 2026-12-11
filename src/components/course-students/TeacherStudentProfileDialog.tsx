import type { ScheduleResourceStatus } from '../../hooks/useScheduleResource'
import type { CourseStudent, CourseStudentProfile } from '../../services/courseStudentService'
import type { UserProfile } from '../../services/userService'
import UserDetailDialog from '../admin/user-detail-dialog'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import CourseStudentProgress from './CourseStudentProgress'

interface Props {
  student: CourseStudent | null
  courseId: string
  profile: CourseStudentProfile | null | undefined
  resource: { status: ScheduleResourceStatus; errorMessage: string; reload: () => void }
  onClose: () => void
}

export default function TeacherStudentProfileDialog({ student, courseId, profile, resource, onClose }: Props) {
  if (!student) return null

  const user: UserProfile = {
    ...profile?.account,
    id: student.studentId,
    role: 'STUDENT',
    email: '',
    avatarUrl: profile?.avatarUrl ?? student.avatarUrl ?? undefined,
    firstName: profile?.account?.firstName ?? student.fullName,
  }

  return (
    <UserDetailDialog
      user={user}
      loading={resource.status === 'loading'}
      onClose={onClose}
      teacherView={{
        courseId,
        courseTitle: profile?.courseTitle ?? '',
        courseProgress: profile && <CourseStudentProgress profile={profile} />,
        loadError: resource.status === 'ready' ? undefined : (
          <ScheduleResourceState status={resource.status} errorMessage={resource.errorMessage} onRetry={resource.reload}>
            {null}
          </ScheduleResourceState>
        ),
      }}
    />
  )
}
