import type { FeaturedTeacher } from '../../services/teacherService'
import Icon from './Icon'
import LandingLink from './LandingLink'
import TeacherCourseCover from './TeacherCourseCover'
import TeacherCourseLink from './TeacherCourseLink'

export type FlyoutSide = 'right' | 'left' | 'over'

interface TeacherCoursesFlyoutProps {
  id: string
  teacher: FeaturedTeacher
  open: boolean
  side: FlyoutSide
}

// The courses a teacher teaches, unfolding from the side of their card. Its top band continues the
// card's coloured stage, with the course covers fanned out where the card shows the teacher.
export default function TeacherCoursesFlyout({ id, teacher, open, side }: TeacherCoursesFlyoutProps) {
  const covers = teacher.courses.slice(0, 3)

  return (
    <aside
      id={id}
      className="teacher-flyout"
      data-open={open}
      data-side={side}
      aria-label={`Khóa học của ${teacher.name}`}
      aria-hidden={!open}
    >
      <div className="teacher-flyout-stage">
        <div className="teacher-flyout-heading">
          <h4>Khóa học đang dạy</h4>
          <span className="teacher-flyout-count">{teacher.courses.length}</span>
        </div>
        <p className="teacher-flyout-name">{teacher.name}</p>
        <div className="teacher-flyout-covers" aria-hidden="true">
          {covers.map((course, index) => (
            <TeacherCourseCover
              key={course.id}
              course={course}
              className="teacher-flyout-cover"
              style={{ '--i': index - (covers.length - 1) / 2 } as React.CSSProperties}
            />
          ))}
        </div>
      </div>
      <div className="teacher-flyout-list">
        {teacher.courses.map((course) => (
          <TeacherCourseLink key={course.id} course={course} />
        ))}
      </div>
      <div className="relative z-1 border-t border-(--line) bg-(--paper) px-4.5 py-3">
        <LandingLink
          href={`/teachers/${encodeURIComponent(teacher.id)}`}
          onClick={(event) => event.stopPropagation()}
          className="text-link inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          Xem hồ sơ <Icon name="arrow-right" />
        </LandingLink>
      </div>
    </aside>
  )
}
