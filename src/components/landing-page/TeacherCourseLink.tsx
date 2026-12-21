import type { FeaturedTeacherCourse } from '../../services/teacherService'
import { subjectFor } from './course-subjects'
import Icon from './Icon'
import LandingLink from './LandingLink'
import TeacherCourseCover from './TeacherCourseCover'
import { courseHref } from './teacher-showcase-helpers'

export default function TeacherCourseLink({ course }: { course: FeaturedTeacherCourse }) {
  const subject = subjectFor(course.subject)

  return (
    <LandingLink href={courseHref(course.id)} className="teacher-course-link">
      <TeacherCourseCover course={course} className="teacher-course-thumb" />
      <span className="teacher-course-meta">
        <span className="teacher-course-title">{course.title}</span>
        <span className="teacher-course-kind">
          {course.courseType === 'MAIN' ? 'Lộ trình ĐGNL' : subject.short}
        </span>
      </span>
      <span className="teacher-course-arrow" aria-hidden="true">
        <Icon name="arrow-up-right" />
      </span>
    </LandingLink>
  )
}
