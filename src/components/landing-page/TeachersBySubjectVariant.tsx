import { useMemo } from 'react'
import type { FeaturedTeacher } from '../../services/teacherService'
import Icon from './Icon'
import TeacherAvatar from './TeacherAvatar'
import TeacherCourseLink from './TeacherCourseLink'
import { formatExperience, groupTeachersBySubject } from './teacher-showcase-helpers'

// Phương án 5 (?gv=5): Chia theo môn — mỗi môn một hàng gồm các giáo viên của môn đó và các khóa học.
export default function TeachersBySubjectVariant({ teachers }: { teachers: FeaturedTeacher[] }) {
  const groups = useMemo(() => groupTeachersBySubject(teachers), [teachers])

  return (
    <div className="teacher-subject-rows">
      {groups.map(({ subject, teachers: subjectTeachers, courses }) => (
        <section
          key={subject.key}
          className="teacher-subject-row"
          aria-label={`Giáo viên môn ${subject.label}`}
          style={{ '--subject-tone': subject.tone, '--subject-soft': subject.soft } as React.CSSProperties}
        >
          <div className="teacher-subject-row-head">
            <span className="teacher-subject-icon" style={{ background: subject.soft, color: subject.tone }}>
              <Icon name={subject.icon} />
            </span>
            <div>
              <h3>{subject.label}</h3>
            </div>
          </div>

          <div className="teacher-subject-row-teachers">
            {subjectTeachers.map((teacher) => {
              const exp = formatExperience(teacher.yearsOfExperience)
              return (
                <article key={teacher.id} className="teacher-subject-teacher">
                  <div className="teacher-subject-teacher-visual" style={{ background: subject.soft }}>
                    <TeacherAvatar teacher={teacher} mode="portrait" />
                  </div>
                  <div className="teacher-subject-teacher-info">
                    <div className="teacher-card-head">
                      <h4>{teacher.name}</h4>
                      {teacher.title && <p className="teacher-title">{teacher.title}</p>}
                      {exp && <p className="teacher-exp-inline">{exp}</p>}
                    </div>
                    {teacher.bio && <p className="teacher-bio">{teacher.bio}</p>}
                    {teacher.highlights.length > 0 && (
                      <ul className="teacher-highlights">
                        {teacher.highlights.slice(0, 2).map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              )
            })}
          </div>

          {courses.length > 0 && (
            <div className="teacher-subject-row-courses">
              <span className="teacher-courses-heading">Khóa học giảng dạy ({courses.length})</span>
              <div className="teacher-subject-courses-grid">
                {courses.map((course) => (
                  <TeacherCourseLink key={course.id} course={course} />
                ))}
              </div>
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
