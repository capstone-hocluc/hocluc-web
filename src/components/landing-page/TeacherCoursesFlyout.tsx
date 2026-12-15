import type { FeaturedTeacher } from '../../services/teacherService'
import type { SubjectStyle } from './course-subjects'
import TeacherAvatar from './TeacherAvatar'
import TeacherCourseLink from './TeacherCourseLink'

export type FlyoutSide = 'right' | 'left' | 'over'

interface TeacherCoursesFlyoutProps {
  id: string
  teacher: FeaturedTeacher
  subject: SubjectStyle
  open: boolean
  side: FlyoutSide
}

// The courses a teacher teaches, unfolding from the side of their card over the neighbouring card.
export default function TeacherCoursesFlyout({ id, teacher, subject, open, side }: TeacherCoursesFlyoutProps) {
  return (
    <aside
      id={id}
      className="teacher-flyout"
      data-open={open}
      data-side={side}
      aria-label={`Khóa học của ${teacher.name}`}
      aria-hidden={!open}
      style={{ '--subject-tone': subject.tone, '--subject-soft': subject.soft } as React.CSSProperties}
    >
      <header className="teacher-flyout-head">
        <TeacherAvatar teacher={teacher} mode="avatar" className="teacher-flyout-avatar" loading="lazy" />
        <div className="min-w-0">
          <h4>Khóa học đang dạy</h4>
          <p>{teacher.name}</p>
        </div>
        <span className="teacher-flyout-count">{teacher.courses.length}</span>
      </header>
      <div className="teacher-flyout-list">
        {teacher.courses.map((course) => (
          <TeacherCourseLink key={course.id} course={course} />
        ))}
      </div>
    </aside>
  )
}
