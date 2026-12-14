import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import type { FeaturedTeacher } from '../../services/teacherService'
import Icon from './Icon'
import TeacherAvatar from './TeacherAvatar'
import TeacherCourseLink from './TeacherCourseLink'
import { formatExperience, teacherPrimarySubject } from './teacher-showcase-helpers'

// Phương án 4 (?gv=4): Bức tường avatar tròn, bấm vào mở bảng chi tiết kèm khóa học.
export default function TeachersAvatarWallVariant({ teachers }: { teachers: FeaturedTeacher[] }) {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null)
  const activeTeacher = teachers.find((teacher) => teacher.id === selectedTeacherId) ?? null
  const activeSubject = activeTeacher ? teacherPrimarySubject(activeTeacher) : null
  const activeExp = activeTeacher ? formatExperience(activeTeacher.yearsOfExperience) : null

  return (
    <>
      <div className="teacher-wall-grid">
        {teachers.map((teacher) => {
          const subject = teacherPrimarySubject(teacher)
          return (
            <button
              key={teacher.id}
              type="button"
              className="teacher-wall-tile"
              onClick={() => setSelectedTeacherId(teacher.id)}
              aria-label={`Xem hồ sơ và khóa học của ${teacher.name}`}
              style={{ '--subject-tone': subject.tone, '--subject-soft': subject.soft } as React.CSSProperties}
            >
              <span className="teacher-wall-ring">
                <TeacherAvatar teacher={teacher} mode="avatar" className="teacher-wall-avatar" />
                <span className="teacher-wall-count">{teacher.courses.length} khóa</span>
              </span>
              <strong className="teacher-wall-name">{teacher.name}</strong>
              <span className="teacher-wall-subject" style={{ color: subject.tone }}>
                {subject.short}
              </span>
            </button>
          )
        })}
      </div>

      <Dialog.Root
        open={Boolean(activeTeacher)}
        onOpenChange={(open) => {
          if (!open) setSelectedTeacherId(null)
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="teacher-dialog-overlay" />
          <Dialog.Content className="teacher-dialog-content">
            {activeTeacher && activeSubject && (
              <>
                <div className="teacher-dialog-top" style={{ background: activeSubject.soft }}>
                  <div className="teacher-dialog-portrait-box">
                    <TeacherAvatar teacher={activeTeacher} mode="portrait" loading="eager" />
                  </div>
                  <div className="teacher-dialog-head">
                    <span className="teacher-subject-pill" style={{ color: activeSubject.tone }}>
                      {activeSubject.label}
                    </span>
                    <Dialog.Title className="teacher-dialog-title">{activeTeacher.name}</Dialog.Title>
                    {activeTeacher.title && (
                      <Dialog.Description className="teacher-title is-large">
                        {activeTeacher.title}
                        {activeExp ? ` · ${activeExp}` : ''}
                      </Dialog.Description>
                    )}
                    {!activeTeacher.title && activeExp && (
                      <Dialog.Description className="teacher-title is-large">{activeExp}</Dialog.Description>
                    )}
                  </div>
                  <Dialog.Close asChild>
                    <button type="button" className="teacher-dialog-close" aria-label="Đóng hồ sơ giáo viên">
                      <Icon name="x" />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="teacher-dialog-body">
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
                      Khóa học đang dạy ({activeTeacher.courses.length})
                    </span>
                    <div className="teacher-spotlight-courses">
                      {activeTeacher.courses.map((course) => (
                        <TeacherCourseLink
                          key={course.id}
                          course={course}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
