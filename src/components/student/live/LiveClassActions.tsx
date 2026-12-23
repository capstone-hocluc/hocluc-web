import type { ConsoleLiveClass } from '../../../services/liveClassService'
import LiveClassFeedback from './LiveClassFeedback'
import LiveClassJoinButton from './LiveClassJoinButton'
import LiveClassRecordingLink from '../../live-room/LiveClassRecordingLink'
import LiveClassSeatRefund from './LiveClassSeatRefund'
import LiveSeatActions from './LiveSeatActions'

interface LiveClassActionsProps {
  liveClass: ConsoleLiveClass
  size?: 'sm' | 'md'
  shape?: 'default' | 'pill'
  showIcon?: boolean
  /** Called once the seat or the feedback changed, so the surrounding list can reload. */
  onChanged?: () => void
  /** False where the card itself opens the recording, so it offers no separate replay button. */
  replay?: boolean
}

/** Everything a student can do with one live class, on every surface that lists it. */
export default function LiveClassActions({
  liveClass,
  size = 'sm',
  shape = 'default',
  showIcon = false,
  onChanged,
  replay = true,
}: LiveClassActionsProps) {
  if (liveClass.status === 'CANCELLED') return null

  if (liveClass.status === 'LIVE') {
    return (
      <LiveClassJoinButton
        liveClass={liveClass}
        size={size}
        shape={shape}
        showIcon={showIcon}
        onJoined={onChanged}
      />
    )
  }

  if (liveClass.status === 'COMPLETED') {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {replay && <LiveClassRecordingLink liveClass={liveClass} size={size} shape={shape} />}
        <LiveClassFeedback liveClass={liveClass} size={size} onChanged={onChanged} />
      </div>
    )
  }

  if (liveClass.status === 'TEACHER_ABSENT') return <LiveClassSeatRefund liveClass={liveClass} />

  return <LiveSeatActions liveClass={liveClass} size={size} shape={shape} onChanged={onChanged} />
}
