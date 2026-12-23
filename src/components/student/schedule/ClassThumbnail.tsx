import { useState, type CSSProperties } from 'react'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { Play } from '../../console/icons'
import { subjectFor } from '../../landing-page/course-subjects'
import { durationLabel, startLabel } from './classPresentation'
import styles from './ClassThumbnail.module.css'

/** `playable`: the cover opens the class's recording, so it carries a play mark. */
export default function ClassThumbnail({ item, playable = false }: { item: ConsoleLiveClass; playable?: boolean }) {
  const [failed, setFailed] = useState<string[]>([])
  const portrait = item.teacherPortraitUrl
  const avatar = item.teacherAvatarUrl
  const src = [portrait, avatar].find(url => url && !failed.includes(url))
  const subject = subjectFor(item.subjectName || item.courseTitle || item.title)
  const label = item.subjectName || (subject.key.startsWith('khac-') ? 'Lớp học' : subject.short)
  const live = item.status === 'LIVE'
  const ended = ['CANCELLED', 'COMPLETED', 'TEACHER_ABSENT'].includes(item.status)

  return <div className={styles.frame} aria-hidden="true" data-ended={ended}
    style={{ '--ink': subject.tone, '--soft': subject.soft } as CSSProperties}>
    <img className={src && src === avatar ? styles.avatar : styles.portrait}
      src={src || '/mascot/01.png'} alt="" loading="lazy"
      onError={() => { if (src) setFailed(previous => [...previous, src]) }} />
    <span className={live ? styles.live : styles.start}>{live ? 'TRỰC TIẾP' : startLabel(item.startTime)}</span>
    <strong className={styles.title}>{item.title}</strong>
    <span className={styles.subject}>{label}</span>
    <span className={styles.duration}>{durationLabel(item)}</span>
    {playable && <span className={styles.play}><Play /></span>}
  </div>
}
