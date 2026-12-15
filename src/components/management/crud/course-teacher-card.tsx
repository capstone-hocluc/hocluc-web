import type { ReactNode } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '../../tailgrids/core/avatar'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((word) => word[0]?.toUpperCase())
    .join('')

export default function CourseTeacherCard({
  teacher,
  detail,
  badge,
  children,
}: {
  teacher: { name: string; avatarUrl?: string | null; subjects?: { name: string }[] }
  detail?: string
  badge?: ReactNode
  children?: ReactNode
}) {
  const description =
    detail ??
    (teacher.subjects &&
      (teacher.subjects.map((subject) => subject.name).join(', ') || 'Chưa thêm môn dạy'))

  return (
    <li className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 py-2">
      <Avatar size="md" className="text-sm" aria-hidden="true">
        {teacher.avatarUrl && <AvatarImage src={teacher.avatarUrl} alt="" />}
        <AvatarFallback>{initials(teacher.name)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-24 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-medium text-text-primary" title={teacher.name}>
            {teacher.name}
          </span>
          {badge}
        </div>
        {description && (
          <span className="truncate text-sm text-text-secondary" title={description}>
            {description}
          </span>
        )}
      </div>
      {children && <div className="ml-auto flex shrink-0 gap-2">{children}</div>}
    </li>
  )
}
