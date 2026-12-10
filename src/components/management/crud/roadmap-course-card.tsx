import { useState, type DragEvent } from 'react'
import { cn } from '../../../lib/cn'
import Status from '../../console/status'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  GripVertical,
  MoreHorizontal,
  Trash2,
} from '../../console/icons'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../tailgrids/core/dropdown'
import type { CourseAdmin, CourseAdminSection } from '../../../services/courseAdminService'
import { ACROSS_NAME, sectionSubject } from './roadmap-courses'

const itemClass = 'cursor-pointer px-3 py-2'

/**
 * One course of a roadmap as buyers see it on the landing page: cover, label, subject colour and
 * name. Dragged by its handle onto another card or phase; the ⋯ menu does the same from the keyboard.
 */
export default function RoadmapCourseCard({
  course,
  section,
  readOnly,
  busy,
  first,
  last,
  dragging,
  over,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onMovePhase,
  onShift,
  onRemove,
}: {
  course: CourseAdmin
  section: CourseAdminSection
  readOnly: boolean
  busy: boolean
  first: boolean
  last: boolean
  dragging: boolean
  over: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onDragOver: (event: DragEvent) => void
  onDrop: (event: DragEvent) => void
  onMovePhase: (phaseId: string | null) => void
  onShift: (step: -1 | 1) => void
  onRemove: () => void
}) {
  const [armed, setArmed] = useState(false)
  const [coverFailed, setCoverFailed] = useState(false)
  const subject = sectionSubject(section)
  const cover = section.imageUrl && !coverFailed ? section.imageUrl : null
  const otherPhases = [
    ...course.phases.map((phase) => ({ id: phase.id as string | null, name: phase.name })),
    { id: null, name: ACROSS_NAME },
  ].filter((phase) => phase.id !== section.phaseId)

  return (
    <li
      draggable={!readOnly && armed}
      onDragStart={(event) => {
        if (!armed) return event.preventDefault()
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', section.id)
        onDragStart()
      }}
      onDragEnd={() => {
        setArmed(false)
        onDragEnd()
      }}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border border-card-border bg-card-background transition-colors',
        dragging && 'opacity-40',
        over && 'border-input-primary-focus-border ring-2 ring-input-primary-focus-border/30'
      )}
    >
      <div className="relative aspect-video" style={{ background: subject.soft }}>
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span
            className="grid h-full place-items-center px-3 text-center text-sm font-semibold"
            style={{ color: subject.tone }}
          >
            {subject.short}
          </span>
        )}
        {section.status !== 'PUBLISHED' && (
          <span className="absolute top-2 left-2">
            <Status tone="neutral">{section.status === 'DRAFT' ? 'Nháp' : 'Đã lưu trữ'}</Status>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap gap-1.5">
          <span
            className="rounded-md px-2 py-0.5 text-xs font-semibold"
            style={{ background: subject.soft, color: subject.tone }}
          >
            {subject.short}
          </span>
          {section.labelName && (
            <span className="rounded-md bg-background-gray-secondary px-2 py-0.5 text-xs font-semibold text-text-secondary">
              {section.labelName}
            </span>
          )}
        </div>
        <h4 className="line-clamp-2 text-sm leading-snug font-semibold text-text-primary">
          {section.title}
        </h4>
        {!readOnly && (
          <div className="mt-auto flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={busy}
              aria-label={`Kéo ${section.title} sang chỗ khác`}
              title="Kéo để sắp xếp hoặc chuyển giai đoạn"
              onPointerDown={() => setArmed(true)}
              onPointerUp={() => setArmed(false)}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                event.preventDefault()
                onShift(event.key === 'ArrowUp' ? -1 : 1)
              }}
              className="grid size-8 cursor-grab place-items-center rounded-md text-text-tertiary enabled:hover:text-text-primary active:cursor-grabbing disabled:opacity-40"
            >
              <GripVertical size={16} aria-hidden="true" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Thao tác với ${section.title}`}
                isDisabled={busy}
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-icon-tertiary hover:bg-background-gray-primary hover:text-icon-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MoreHorizontal size={18} />
              </DropdownMenuTrigger>
              <DropdownMenuContent placement="bottom end" className="min-w-52 p-1.5">
                {otherPhases.map((phase) => (
                  <DropdownMenuItem
                    key={phase.id ?? 'across'}
                    className={itemClass}
                    onAction={() => onMovePhase(phase.id)}
                  >
                    <ArrowRight size={16} />
                    Chuyển sang {phase.name}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuItem
                  className={itemClass}
                  isDisabled={first}
                  onAction={() => onShift(-1)}
                >
                  <ArrowUp size={16} />
                  Lên
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={itemClass}
                  isDisabled={last}
                  onAction={() => onShift(1)}
                >
                  <ArrowDown size={16} />
                  Xuống
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuItem
                  className={`${itemClass} text-danger focus:text-danger`}
                  onAction={onRemove}
                >
                  <Trash2 size={16} />
                  Gỡ khỏi lộ trình
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </li>
  )
}
