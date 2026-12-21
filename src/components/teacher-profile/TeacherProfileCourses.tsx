import { ArrowUpRight } from '../console/icons'
import LandingLink from '../landing-page/LandingLink'
import TeacherCourseCover from '../landing-page/TeacherCourseCover'
import { subjectFor } from '../landing-page/course-subjects'
import type { PublicTeacherCourse } from '../../services/teacherDocumentService'

interface TeacherProfileCoursesProps {
  courses: PublicTeacherCourse[]
  compact?: boolean
  openInNewTab?: boolean
}

export default function TeacherProfileCourses({
  courses,
  compact = false,
  openInNewTab = false,
}: TeacherProfileCoursesProps) {
  if (courses.length === 0) return null

  return (
    <section
      aria-label="Khóa học đang dạy"
      className={
        compact
          ? 'space-y-3'
          : 'space-y-4 rounded-2xl border border-card-border bg-card-background p-6'
      }
    >
      <h2 className={compact ? 'text-base font-semibold text-text-primary' : 'text-2xl! leading-snug! font-semibold tracking-tight! text-text-primary'}>
        Khóa học đang dạy
      </h2>
      <ul className={compact ? 'grid gap-2.5' : 'grid gap-3 sm:grid-cols-2'}>
        {courses.map((course) => {
          const href = `/courses/${encodeURIComponent(course.id)}`
          const subject = subjectFor(course.subject)
          const kind = course.courseType === 'MAIN' ? 'Lộ trình ĐGNL' : subject.short
          const cardContent = (
            <>
              <div className="aspect-16/10 w-24 shrink-0 overflow-hidden rounded-lg">
                <TeacherCourseCover course={course} className="size-full object-cover" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="line-clamp-2 text-sm font-semibold text-text-primary group-hover:text-primary-text">
                  {course.title}
                </p>
                <p className="text-xs text-text-tertiary">{kind}</p>
              </div>
              <ArrowUpRight size={16} className="shrink-0 text-text-tertiary group-hover:text-primary-text" />
            </>
          )

          return (
            <li key={course.id}>
              {openInNewTab ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-xl border border-card-border p-3 transition-colors hover:border-brand-400 hover:bg-background-gray-primary"
                >
                  {cardContent}
                </a>
              ) : (
                <LandingLink
                  href={href}
                  className="group flex items-center gap-3 rounded-xl border border-card-border p-3 transition-colors hover:border-brand-400 hover:bg-background-gray-primary"
                >
                  {cardContent}
                </LandingLink>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
