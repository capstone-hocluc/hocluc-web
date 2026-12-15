import { useState } from 'react'
import type { FeaturedTeacherCourse } from '../../services/teacherService'
import { subjectFor } from './course-subjects'
import Icon from './Icon'

interface TeacherCourseCoverProps {
  course: FeaturedTeacherCourse
  className?: string
  style?: React.CSSProperties
}

// A course's cover picture, or its subject's icon on the subject's colour when it has none or it fails to load.
export default function TeacherCourseCover({ course, className = '', style }: TeacherCourseCoverProps) {
  const [failed, setFailed] = useState(false)
  const subject = subjectFor(course.subject)
  const cover = course.imageUrl && !failed ? course.imageUrl : null

  return (
    <span className={className} style={{ background: subject.soft, color: subject.tone, ...style }}>
      {cover ? (
        <img src={cover} alt="" decoding="async" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Icon name={subject.icon} />
      )}
    </span>
  )
}
