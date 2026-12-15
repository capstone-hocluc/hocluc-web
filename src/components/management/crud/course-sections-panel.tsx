import { useState, type DragEvent } from 'react'
import Panel from '../../console/panel'
import Button from '../../console/button'
import { Plus } from '../../console/icons'
import type { CourseAdmin } from '../../../services/courseAdminService'
import type { CourseMutation, CourseRemoval } from './course-labels'
import RoadmapCoverage from './roadmap-coverage'
import RoadmapCourseCard from './roadmap-course-card'
import RoadmapAddCourseDialog from './roadmap-add-course-dialog'
import { phaseGroups, phaseNeighbour, reorderedIds } from './roadmap-courses'

interface Props {
  course: CourseAdmin
  readOnly: boolean
  busy: boolean
  mutate: CourseMutation
  remove: CourseRemoval
  assignPhase: (linkId: string, phaseId: string | null) => Promise<boolean>
}

/**
 * The courses a roadmap is made of, by phase, as cards with the cover buyers see. A card is dragged
 * onto another card to sit before it, or onto a phase to move there. The backend keeps the table name
 * `course_sections`, hence the file name.
 */
export default function CourseSectionsPanel({
  course,
  readOnly,
  busy,
  mutate,
  remove,
  assignPhase,
}: Props) {
  const [adding, setAdding] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overKey, setOverKey] = useState<string | null>(null)
  const groups = phaseGroups(course)
  const phased = course.phases.length > 0

  const order = (ids: string[]) => mutate('sections/order', 'PUT', { ids })
  const moveToPhase = async (id: string, phaseId: string | null) => {
    const section = course.sections.find((item) => item.id === id)
    if (section && section.phaseId !== phaseId) await assignPhase(id, phaseId)
  }
  const shift = (id: string, step: -1 | 1) => {
    const neighbour = phaseNeighbour(course.sections, id, step)
    if (neighbour) void order(reorderedIds(course.sections, id, neighbour))
  }
  const dropOnCard = async (event: DragEvent, targetId: string, phaseId: string | null) => {
    event.preventDefault()
    event.stopPropagation()
    const id = dragId
    setDragId(null)
    setOverKey(null)
    if (!id || id === targetId) return
    await moveToPhase(id, phaseId)
    await order(reorderedIds(course.sections, id, targetId))
  }
  const dropOnPhase = async (event: DragEvent, phaseId: string | null) => {
    event.preventDefault()
    const id = dragId
    setDragId(null)
    setOverKey(null)
    if (id) await moveToPhase(id, phaseId)
  }
  const allowDrop = (event: DragEvent, key: string) => {
    if (!dragId) return
    event.preventDefault()
    event.stopPropagation()
    setOverKey(key)
  }

  return (
    <Panel
      title="Khóa trong lộ trình"
      action={
        !readOnly && (
          <Button size="sm" disabled={busy} onClick={() => setAdding(true)}>
            <Plus size={16} />
            Thêm khóa
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-6">
        <p className="text-sm text-text-secondary">
          {course.sections.length} khóa
          {phased && ` · ${course.phases.length} giai đoạn`}
        </p>
        {course.sections.length > 0 && phased && <RoadmapCoverage course={course} />}
        {course.sections.length === 0 ? (
          <p className="text-sm text-text-tertiary">
            Lộ trình chưa có khóa nào. Phần này là tùy chọn: lộ trình vẫn bán được nếu có chương đã
            xuất bản.
          </p>
        ) : (
          groups
            .filter((group) => phased || group.sections.length)
            .map((group) => (
              <section
                key={group.key}
                aria-label={group.name}
                onDragOver={(event) => allowDrop(event, group.key)}
                onDragLeave={() => setOverKey((key) => (key === group.key ? null : key))}
                onDrop={(event) => void dropOnPhase(event, group.phaseId)}
                className={`flex flex-col gap-3 rounded-xl p-2 transition-colors ${overKey === group.key ? 'bg-badge-blue-background/60' : ''}`}
              >
                {phased && (
                  <h3 className="flex items-baseline gap-2 font-semibold text-text-primary">
                    {group.name}
                    <span className="text-sm font-normal text-text-tertiary">
                      {group.sections.length} khóa
                    </span>
                  </h3>
                )}
                {group.sections.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-card-border px-3 py-6 text-center text-sm text-text-tertiary">
                    Chưa có khóa. Kéo thẻ vào đây hoặc thêm khóa.
                  </p>
                ) : (
                  <ol className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
                    {group.sections.map((section, index) => (
                      <RoadmapCourseCard
                        key={section.id}
                        course={course}
                        section={section}
                        readOnly={readOnly}
                        busy={busy}
                        first={index === 0}
                        last={index === group.sections.length - 1}
                        dragging={dragId === section.id}
                        over={overKey === section.id}
                        onDragStart={() => setDragId(section.id)}
                        onDragEnd={() => {
                          setDragId(null)
                          setOverKey(null)
                        }}
                        onDragOver={(event) => allowDrop(event, section.id)}
                        onDrop={(event) => void dropOnCard(event, section.id, group.phaseId)}
                        onMovePhase={(phaseId) => void moveToPhase(section.id, phaseId)}
                        onShift={(step) => shift(section.id, step)}
                        onRemove={() => remove(`sections/${section.id}`, section.title)}
                      />
                    ))}
                  </ol>
                )}
              </section>
            ))
        )}
      </div>
      {adding && (
        <RoadmapAddCourseDialog
          course={course}
          busy={busy}
          onAdd={(sectionCourseId, phaseId) =>
            mutate('sections', 'POST', { sectionCourseId, phaseId })
          }
          onClose={() => setAdding(false)}
        />
      )}
    </Panel>
  )
}
