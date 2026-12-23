import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { initialsOf } from '../../../lib/liveScheduleFormat'
import Avatar from '../../ui/Avatar'
import LiveClassActions from '../live/LiveClassActions'
import { useLiveClassRecording } from '../../live-room/useLiveClassRecording'
import ClassThumbnail from './ClassThumbnail'
import TeacherName from './TeacherName'
import { classStatus, startLabel } from './classPresentation'
import styles from './ClassThumbnail.module.css'
import AppLink from '../../landing-page/AppLink'
import { replayLinkState } from '../live/replay/replayLink'
import { studentRoutes } from '../../../lib/studentRoutes'

export default function ClassTile({ item, onChanged }: { item: ConsoleLiveClass; onChanged: () => void }) {
  const teacher = item.instructorName || item.teacherName
  // An ended class with a recording plays from its cover, the way a video list does.
  const recording = useLiveClassRecording(item, false)
  return <article className="flex min-w-0 flex-col gap-3">
    {recording.url
      ? <AppLink href={studentRoutes.liveReplay(item.id)} state={replayLinkState()} className={styles.replay} aria-label={`Xem lại ${item.title}`}>
          <ClassThumbnail item={item} playable />
        </AppLink>
      : <ClassThumbnail item={item} />}
    <div className="flex gap-3">
      <Avatar src={item.teacherAvatarUrl ?? undefined} fallback={initialsOf(teacher || item.title)} />
      <div className="min-w-0 text-sm text-text-secondary">
        <h3 title={item.title} className="line-clamp-2 text-base leading-tight font-bold wrap-anywhere text-text-heading">{item.title}</h3>
        <p className="mt-1 truncate"><TeacherName item={item} /></p>
        <p className="text-xs">{classStatus(item)} · {startLabel(item.startTime)}</p>
      </div>
    </div>
    <div className="mt-auto">
      {recording.status && <p role="status" className="mb-2 text-sm text-text-secondary">{recording.status}</p>}
      <LiveClassActions liveClass={item} shape="pill" onChanged={onChanged} replay={false} />
    </div>
  </article>
}
