import { useMemo, useState } from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import type { FeaturedTeacher } from '../../services/teacherService'
import TeacherAvatar from './TeacherAvatar'
import TeacherCourseLink from './TeacherCourseLink'
import {
  formatExperience,
  groupTeachersBySubject,
  teacherPrimarySubject,
} from './teacher-showcase-helpers'

const ALL_TAB = 'tat-ca'

// Phương án 2 (?gv=2): Lưới thẻ theo môn có tab lọc môn.
export default function TeachersSubjectGridVariant({ teachers }: { teachers: FeaturedTeacher[] }) {
  const groups = useMemo(() => groupTeachersBySubject(teachers), [teachers])
  const [activeTab, setActiveTab] = useState(ALL_TAB)

  const currentTab =
    activeTab === ALL_TAB || groups.some((group) => group.subject.key === activeTab)
      ? activeTab
      : ALL_TAB

  const visibleTeachers =
    currentTab === ALL_TAB
      ? teachers
      : groups.find((group) => group.subject.key === currentTab)?.teachers ?? teachers

  return (
    <Tabs.Root value={currentTab} onValueChange={setActiveTab} className="flex flex-col gap-7">
      <div className="teacher-tabs-wrap">
        <Tabs.List aria-label="Lọc giáo viên theo môn" className="teacher-tabs-list">
          <Tabs.Trigger value={ALL_TAB} className="teacher-tab-trigger">
            Tất cả ({teachers.length})
          </Tabs.Trigger>
          {groups.map(({ subject, teachers: subjectTeachers }) => (
            <Tabs.Trigger key={subject.key} value={subject.key} className="teacher-tab-trigger">
              {subject.short} ({subjectTeachers.length})
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </div>

      <Tabs.Content value={currentTab} className="focus-visible:outline-none!">
        <div className="teacher-grid-3">
          {visibleTeachers.map((teacher) => {
            const subject = teacherPrimarySubject(teacher)
            const exp = formatExperience(teacher.yearsOfExperience)
            return (
              <article key={teacher.id} className="teacher-grid-card">
                <div className="teacher-grid-card-top" style={{ background: subject.soft }}>
                  <div className="teacher-grid-identity">
                    <span className="teacher-subject-pill" style={{ color: subject.tone }}>
                      {subject.short}
                    </span>
                    <h3>{teacher.name}</h3>
                    {teacher.title && <p className="teacher-title">{teacher.title}</p>}
                    {exp && <p className="teacher-exp-inline">{exp}</p>}
                  </div>
                  <div className="teacher-grid-portrait-wrap">
                    <TeacherAvatar teacher={teacher} mode="portrait" className="teacher-grid-portrait" />
                  </div>
                </div>

                <div className="teacher-grid-card-body">
                  {teacher.bio && <p className="teacher-bio">{teacher.bio}</p>}
                  {teacher.highlights.length > 0 && (
                    <ul className="teacher-highlights">
                      {teacher.highlights.slice(0, 2).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  <div className="teacher-courses-block">
                    <span className="teacher-courses-heading">Khóa học đang dạy</span>
                    <div className="teacher-courses-list">
                      {teacher.courses.map((course) => (
                        <TeacherCourseLink key={course.id} course={course} compact />
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </Tabs.Content>
    </Tabs.Root>
  )
}
