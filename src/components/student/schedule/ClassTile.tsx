import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { initialsOf } from '../../../lib/liveScheduleFormat'
import Avatar from '../../ui/Avatar'
import LiveClassActions from '../live/LiveClassActions'
import ClassThumbnail from './ClassThumbnail'
import TeacherName from './TeacherName'
import { classStatus, startLabel } from './classPresentation'

export default function ClassTile({ item, onChanged }: { item: ConsoleLiveClass; onChanged: () => void }) {
  const teacher = item.instructorName || item.teacherName
  return <article className="flex min-w-0 flex-col gap-3">
    <ClassThumbnail item={item} />
    <div className="flex gap-3">
      <Avatar src={item.teacherAvatarUrl ?? undefined} fallback={initialsOf(teacher || item.title)} />
      <div className="min-w-0 text-sm text-text-secondary">
        <h3 title={item.title} className="line-clamp-2 text-base leading-tight font-bold wrap-anywhere text-text-heading">{item.title}</h3>
        <p className="mt-1 truncate"><TeacherName item={item} /></p>
        <p className="text-xs">{classStatus(item)} · {startLabel(item.startTime)}</p>
      </div>
    </div>
    <div className="mt-auto">
      <LiveClassActions liveClass={item} shape="pill" onChanged={onChanged} />
    </div>
  </article>
}
