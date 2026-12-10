import PageHeading from '../../console/page-heading'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getCategories } from '../../../services/categoryService'
import { getAdminCourse, type CourseAdmin } from '../../../services/courseAdminService'
import { getCourseLabels } from '../../../services/courseLabelService'
import { getCourseTracks } from '../../../services/courseTrackService'
import CourseEditorForm from './course-form/course-editor-form'

interface Props {
  /** The course to edit, or null to create one. */
  courseId: string | null
  /** Subject of the rail selection, used when a new course is created from that subject. */
  initialCategoryId?: string
  onClose: () => void
  onSaved: (course: CourseAdmin) => void
}

export default function CourseEditorPage({ courseId, initialCategoryId, onClose, onSaved }: Props) {
  const course = useScheduleResource(courseId ? `course-detail:${courseId}` : null, () =>
    getAdminCourse(courseId ?? '')
  )
  const categories = useScheduleResource('course-categories', getCategories)
  const labels = useScheduleResource('course-labels', getCourseLabels)
  const tracks = useScheduleResource('course-tracks', getCourseTracks)
  const lists = [categories, labels, tracks]
  const listsReady = lists.every((list) => list.status === 'ready')
  const ready = listsReady && (!courseId || course.status === 'ready')
  const failing = lists.find((list) => list.status === 'error') ?? (courseId ? course : categories)

  return (
    <section className="flex flex-col gap-5">
      <PageHeading
        title={courseId ? 'Sửa khóa học' : 'Tạo khóa học'}
        parent="Khóa học"
        onBack={onClose}
        backLabel={courseId ? 'Quay lại khóa học' : 'Quay lại danh sách khóa'}
      />
      <ScheduleResourceState
        skeleton="detail"
        status={ready ? 'ready' : failing.status}
        errorMessage={failing.errorMessage}
        onRetry={() => {
          lists.forEach((list) => list.reload())
          if (courseId) course.reload()
        }}
      >
        {ready && (
          <CourseEditorForm
            key={course.data?.updatedAt ?? 'new'}
            initial={courseId ? (course.data ?? null) : null}
            categories={categories.data ?? []}
            labels={labels.data ?? []}
            tracks={tracks.data ?? []}
            initialCategoryId={initialCategoryId}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </ScheduleResourceState>
    </section>
  )
}
