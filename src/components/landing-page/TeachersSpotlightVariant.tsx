import { useState } from 'react'
import type { FeaturedTeacher } from '../../services/teacherService'
import Icon from './Icon'
import TeacherAvatar from './TeacherAvatar'
import TeacherCourseLink from './TeacherCourseLink'
import { formatExperience, teacherPrimarySubject } from './teacher-showcase-helpers'

// Phương án 3 (?gv=3 — đề xuất): Một giáo viên nổi bật lớn + dãy avatar nhỏ để đổi người, bên cạnh là các khóa của người đó.
export default function TeachersSpotlightVariant({ teachers }: { teachers: FeaturedTeacher[] }) {
  const [selectedId, setSelectedId] = useState<string>(() => teachers[0]?.id ?? '')
  const currentIndex = Math.max(
    0,
    teachers.findIndex((teacher) => teacher.id === selectedId)
  )
  const activeTeacher = teachers[currentIndex] ?? teachers[0]

  if (!activeTeacher) return null

  const subject = teacherPrimarySubject(activeTeacher)
  const exp = formatExperience(activeTeacher.yearsOfExperience)
  const stepTeacher = (delta: number) => {
    const nextIndex = (currentIndex + delta + teachers.length) % teachers.length
    setSelectedId(teachers[nextIndex].id)
  }

  return (
    <div className="teacher-spotlight">
      <article className="teacher-spotlight-stage">
        <div
          className="teacher-spotlight-visual"
          style={{ background: subject.soft, '--subject-tone': subject.tone } as React.CSSProperties}
        >
          <div className="teacher-spotlight-badges">
            <span className="teacher-subject-pill" style={{ color: subject.tone }}>
              {subject.label}
            </span>
            {exp && <span className="teacher-exp-pill">{exp}</span>}
          </div>
          <TeacherAvatar
            teacher={activeTeacher}
            mode="portrait"
            loading="eager"
            className="teacher-spotlight-portrait"
          />
        </div>

        <div className="teacher-spotlight-info">
          <div className="teacher-spotlight-header">
            <div>
              <h3>{activeTeacher.name}</h3>
              {activeTeacher.title && <p className="teacher-title is-large">{activeTeacher.title}</p>}
            </div>
            <div className="teacher-spotlight-arrows">
              <button
                type="button"
                className="teacher-nav-btn"
                aria-label="Giáo viên trước"
                onClick={() => stepTeacher(-1)}
              >
                <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                className="teacher-nav-btn"
                aria-label="Giáo viên tiếp theo"
                onClick={() => stepTeacher(1)}
              >
                <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>

          {activeTeacher.bio && <p className="teacher-bio is-large">{activeTeacher.bio}</p>}

          {activeTeacher.highlights.length > 0 && (
            <ul className="teacher-highlights is-large">
              {activeTeacher.highlights.map((item) => (
                <li key={item}>
                  <Icon name="check" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="teacher-courses-block">
            <span className="teacher-courses-heading">
              Các khóa {activeTeacher.name} đang dạy ({activeTeacher.courses.length})
            </span>
            <div className="teacher-spotlight-courses">
              {activeTeacher.courses.map((course) => (
                <TeacherCourseLink key={course.id} course={course} />
              ))}
            </div>
          </div>
        </div>
      </article>

      <div className="teacher-roster" role="listbox" aria-label="Chọn giáo viên để xem chi tiết">
        {teachers.map((teacher) => {
          const itemSubject = teacherPrimarySubject(teacher)
          const active = teacher.id === activeTeacher.id
          return (
            <button
              key={teacher.id}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => setSelectedId(teacher.id)}
              className={`teacher-roster-btn${active ? ' is-active' : ''}`}
              style={{ '--subject-tone': itemSubject.tone } as React.CSSProperties}
            >
              <span className="teacher-roster-avatar">
                <TeacherAvatar teacher={teacher} mode="avatar" />
              </span>
              <span className="teacher-roster-text">
                <strong>{teacher.name}</strong>
                <span>{itemSubject.short}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
