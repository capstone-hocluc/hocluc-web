import type { ReactNode } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '../../tailgrids/core/avatar'
import type { CourseTeacherChoice } from '../../../services/courseAdminService'
import { cn } from '../../../lib/cn'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((word) => word[0]?.toUpperCase())
    .join('')

/** A teacher by face: photo, name and the subjects they teach, with the buttons the caller gives. */
export default function CourseTeacherCard({
  teacher,
  badge,
  highlight,
  children,
}: {
  teacher: CourseTeacherChoice
  badge?: ReactNode
  highlight?: boolean
  children?: ReactNode
}) {
  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-xl border px-3 py-3',
        highlight ? 'border-primary bg-primary/5' : 'border-card-border'
      )}
    >
      <Avatar size="lg">
        {teacher.avatarUrl && <AvatarImage src={teacher.avatarUrl} alt={teacher.name} />}
        <AvatarFallback>{initials(teacher.name)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium text-text-primary">{teacher.name}</span>
          {badge}
        </div>
        <span className="truncate text-sm text-text-secondary">
          {teacher.subjects.length
            ? teacher.subjects.map((subject) => subject.name).join(', ')
            : 'Chưa gán môn dạy'}
        </span>
      </div>
      {children && <div className="flex shrink-0 gap-2">{children}</div>}
    </li>
  )
}
