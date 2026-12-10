import { useEffect, useState } from 'react'
import ConsoleDialog from '../../console/dialog'
import Button from '../../console/button'
import Field, { fieldControlClass } from '../../console/form-field'
import SelectField from '../../console/select-field'
import Status from '../../console/status'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import ChatFilterTabs from '../../console/chat/chat-filter-tabs'
import { Search } from '../../console/icons'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getCategories } from '../../../services/categoryService'
import { getAdminCourses, type CourseAdmin } from '../../../services/courseAdminService'
import { subjectRows } from '../../../lib/subject-rows'
import { ACROSS, phaseName, sectionSubject } from './roadmap-courses'

const ALL = 'ALL'

/**
 * Finds a course to add to the roadmap: by name and subject, each with its cover, and into the phase
 * picked here. Courses already in the roadmap stay listed, dimmed, with the phase they are in.
 */
export default function RoadmapAddCourseDialog({
  course,
  busy,
  onAdd,
  onClose,
}: {
  course: CourseAdmin
  busy: boolean
  onAdd: (sectionCourseId: string, phaseId: string | null) => Promise<boolean>
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [subject, setSubject] = useState(ALL)
  const [phase, setPhase] = useState(course.phases[0]?.id ?? ACROSS)
  useEffect(() => {
    const wait = setTimeout(() => setTerm(query.trim()), 250)
    return () => clearTimeout(wait)
  }, [query])

  const categories = useScheduleResource('course-categories', getCategories)
  const courses = useScheduleResource(`roadmap-add:${course.id}:${term}:${subject}`, () =>
    getAdminCourses({
      query: term || undefined,
      type: 'SECTION',
      categoryId: subject === ALL ? undefined : subject,
      // A roadmap on sale may only take courses that are on sale too.
      status: course.status === 'PUBLISHED' ? 'PUBLISHED' : undefined,
      size: 50,
    })
  )
  const roots = subjectRows(categories.data ?? []).filter((row) => !row.child)
  const linked = new Map(course.sections.map((section) => [section.sectionCourseId, section]))
  const list = (courses.data?.content ?? []).filter((item) => item.id !== course.id)
  const phaseId = phase === ACROSS ? null : phase

  return (
    <ConsoleDialog
      open
      onClose={onClose}
      title="Thêm khóa vào lộ trình"
      maxWidth={760}
      height={720}
    >
      <div className="flex flex-col gap-4">
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-tertiary"
            />
            <input
              type="search"
              aria-label="Tìm khóa"
              placeholder="Tìm theo tên khóa"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${fieldControlClass} pl-9`}
            />
          </div>
          <Field label="Thêm vào">
            <SelectField
              ariaLabel="Giai đoạn"
              value={phase}
              onChange={setPhase}
              options={[
                ...course.phases.map((item) => ({ id: item.id, label: item.name })),
                { id: ACROSS, label: 'Xuyên suốt lộ trình' },
              ]}
            />
          </Field>
        </div>
        <ChatFilterTabs
          label="Lọc theo môn"
          wrap
          value={subject}
          onChange={setSubject}
          tabs={[
            { id: ALL, label: 'Tất cả' },
            ...roots.map((row) => ({ id: row.category.id, label: row.category.name })),
          ]}
        />
        <ScheduleResourceState
          skeleton="table"
          status={courses.status}
          errorMessage={courses.errorMessage}
          onRetry={courses.reload}
        >
          {list.length === 0 ? (
            <p className="text-sm text-text-tertiary">Không có khóa nào khớp.</p>
          ) : (
            <ul className="divide-y divide-card-border">
              {list.map((item) => {
                const inRoadmap = linked.get(item.id)
                const tone = sectionSubject(item)
                return (
                  <li
                    key={item.id}
                    className={`grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-3 py-3 ${inRoadmap ? 'opacity-55' : ''}`}
                  >
                    <div
                      className="grid aspect-video w-24 place-items-center overflow-hidden rounded-md text-xs font-semibold"
                      style={{ background: tone.soft, color: tone.tone }}
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        tone.short
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="truncate text-sm font-semibold text-text-primary">
                        {item.title}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span
                          className="rounded-md px-1.5 py-0.5 font-semibold"
                          style={{ background: tone.soft, color: tone.tone }}
                        >
                          {tone.short}
                        </span>
                        {item.labelName && (
                          <span className="text-text-tertiary">{item.labelName}</span>
                        )}
                        {item.status !== 'PUBLISHED' && <Status tone="neutral">Nháp</Status>}
                      </span>
                    </div>
                    {inRoadmap ? (
                      <span className="text-sm text-text-tertiary">
                        Đã ở {phaseName(course, inRoadmap.phaseId)}
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        appearance="outline"
                        disabled={busy}
                        onClick={() => void onAdd(item.id, phaseId)}
                      >
                        Thêm
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </ScheduleResourceState>
      </div>
    </ConsoleDialog>
  )
}
