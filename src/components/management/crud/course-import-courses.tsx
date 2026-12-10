import Button from '../../console/button'
import Status from '../../console/status'
import type { CourseImportLine } from '../../../services/courseImportService'

/** The courses the file makes; once they are saved each title opens that course. */
export default function CourseImportCourses({
  courses,
  onOpenCourse,
}: {
  courses: CourseImportLine[]
  onOpenCourse?: (id: string) => void
}) {
  return (
    <ul className="flex list-none flex-col gap-2">
      {courses.map((course) => {
        const id = course.id
        const open = id && onOpenCourse ? () => onOpenCourse(id) : null
        return (
          <li
            key={course.slug}
            className="flex items-center gap-3 rounded-lg border border-card-border px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              {open ? (
                <Button
                  appearance="ghost"
                  size="sm"
                  className="h-auto min-w-0 max-w-full justify-start truncate px-0 font-medium"
                  onClick={open}
                >
                  {course.title}
                </Button>
              ) : (
                <p className="truncate text-sm font-medium text-text-primary">{course.title}</p>
              )}
              <p className="truncate text-sm text-text-tertiary">{course.slug}</p>
            </div>
            <Status tone={course.type === 'Lộ trình' ? 'info' : 'neutral'}>{course.type}</Status>
          </li>
        )
      })}
    </ul>
  )
}
