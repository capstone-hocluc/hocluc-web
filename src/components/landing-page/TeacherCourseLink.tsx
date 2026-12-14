import { useState } from 'react'
import type { FeaturedTeacherCourse } from '../../services/teacherService'
import { subjectFor } from './course-subjects'
import Icon from './Icon'
import LandingLink from './LandingLink'
import { courseHref } from './teacher-showcase-helpers'

interface TeacherCourseLinkProps {
  course: FeaturedTeacherCourse
  compact?: boolean
}

export default function TeacherCourseLink({ course, compact = false }: TeacherCourseLinkProps) {
  const [coverFailed, setCoverFailed] = useState(false)
  const subject = subjectFor(course.subject)
  const cover = course.imageUrl && !coverFailed ? course.imageUrl : null

  return (
    <LandingLink
      href={courseHref(course.id)}
      className={`teacher-course-link${compact ? ' is-compact' : ''}`}
    >
      <span className="teacher-course-thumb" style={{ background: subject.soft, color: subject.tone }}>
        {cover ? (
          <img
            src={cover}
            alt=""
            decoding="async"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <Icon name={subject.icon} />
        )}
      </span>
      <span className="teacher-course-meta">
        <span className="teacher-course-title">{course.title}</span>
        {!compact && (
          <span className="teacher-course-kind">
            {course.courseType === 'MAIN' ? 'Lộ trình ĐGNL' : subject.short}
          </span>
        )}
      </span>
      <span className="teacher-course-arrow" aria-hidden="true">
        <Icon name="arrow-up-right" />
      </span>
    </LandingLink>
  )
}
