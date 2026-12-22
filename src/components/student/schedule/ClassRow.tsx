import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { formatTimeRangeFromInstants } from '../../../lib/liveScheduleFormat'
import LiveClassActions from '../live/LiveClassActions'
import ClassThumbnail from './ClassThumbnail'
import TeacherName from './TeacherName'
import { classStatus, toneFor } from './classPresentation'
import styles from './StudentAgendaCard.module.css'

export default function ClassRow({ item, onChanged }: {
  item: ConsoleLiveClass
  onChanged: () => void
}) {
  return <article className={`${styles.classCard} ${styles[toneFor(item)]}`}>
    <ClassThumbnail item={item} />
    <div className={styles.cardInfo}>
      <div className={styles.cardMeta}>
        <span className="font-semibold">{formatTimeRangeFromInstants(item.startTime, item.endTime)}</span>
        <span className={styles.status}>{classStatus(item)}</span>
      </div>
      <h3 className={styles.title} title={item.title}>{item.title}</h3>
      <p className={styles.detail}><TeacherName item={item} /></p>
    </div>
    <div className={styles.actions}>
      <LiveClassActions liveClass={item} shape="pill" onChanged={onChanged} />
    </div>
  </article>
}
