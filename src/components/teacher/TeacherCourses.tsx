import TeacherPageHeader from './TeacherPageHeader'
import TeacherCourseDetail from './TeacherCourseDetail'
import TeacherCourseTable from './TeacherCourseTable'
import ScheduleResourceState from '../console/schedule/schedule-resource-state'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import type { CourseAdmin } from '../../services/courseAdminService'
import { getQuizCourses } from '../../services/quizCourseService'

interface TeacherCoursesProps {
  selectedCourse: Pick<CourseAdmin, 'id' | 'title'> | null
  onOpenCourse: (course: CourseAdmin) => void
  onBack: () => void
}

export default function TeacherCourses({ selectedCourse, onOpenCourse, onBack }: TeacherCoursesProps) {
  const resource = useScheduleResource(selectedCourse ? null : 'teacher-courses', getQuizCourses)
  if (selectedCourse) {
    return <TeacherCourseDetail key={selectedCourse.id} course={selectedCourse} onBack={onBack} />
  }

  const loading = resource.status === 'loading'
  return (
    <section className="flex flex-col gap-5">
      <TeacherPageHeader title="Lớp của tôi" />
      <ScheduleResourceState
        status={loading ? 'ready' : resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
      >
        <TeacherCourseTable courses={resource.data ?? []} loading={loading} onOpen={onOpenCourse} />
      </ScheduleResourceState>
    </section>
  )
}
