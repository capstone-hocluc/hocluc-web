import type { ConsoleLiveClass } from '../../../services/liveClassService'
import AppLink from '../../landing-page/AppLink'

export default function TeacherName({ item }: { item: ConsoleLiveClass }) {
  const name = item.instructorName || item.teacherName
  if (!name || !item.teacherId) return name
  return <AppLink href={`/teachers/${encodeURIComponent(item.teacherId)}`}
    className="font-medium text-primary-text hover:underline">{name}</AppLink>
}
