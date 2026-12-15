import { cn } from '../../../lib/cn'
import type { CourseAdmin } from '../../../services/courseAdminService'
import { coverageSubjects, phaseGroups, sectionSubject } from './roadmap-courses'

/**
 * How many courses of each subject every phase holds. An empty cell shows at a glance a phase that
 * teaches nothing of a subject, before Q&A sessions on it are scheduled there.
 */
export default function RoadmapCoverage({ course }: { course: CourseAdmin }) {
  const subjects = coverageSubjects(course.sections)
  const groups = phaseGroups(course).filter((group) => group.phaseId || group.sections.length)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-1 text-sm">
        <caption className="mb-1 text-left font-semibold text-text-primary">
          Mỗi giai đoạn đủ môn chưa?
        </caption>
        <thead>
          <tr>
            <th className="px-2 py-1 text-left font-medium text-text-tertiary" scope="col">
              Giai đoạn
            </th>
            {subjects.map((subject) => (
              <th
                key={subject.key}
                scope="col"
                className="px-2 py-1 text-center font-medium"
                style={{ color: subject.tone }}
              >
                {subject.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.key}>
              <th scope="row" className="px-2 py-1 text-left font-medium text-text-primary">
                {group.name}
              </th>
              {subjects.map((subject) => {
                const count = group.sections.filter(
                  (section) => sectionSubject(section).key === subject.key
                ).length
                return (
                  <td
                    key={subject.key}
                    className={cn(
                      'rounded-md px-2 py-2 text-center font-semibold',
                      count
                        ? ''
                        : 'border border-dashed border-card-border font-normal text-text-tertiary'
                    )}
                    style={count ? { background: subject.soft, color: subject.tone } : undefined}
                  >
                    {count ? `${count} khóa` : 'Chưa có'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
