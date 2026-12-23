import Button from '../ui/Button'
import AppLink from '../landing-page/AppLink'
import { studentRoutes } from '../../lib/studentRoutes'
import { replayLinkState } from '../student/live/replay/replayLink'
import type { ConsoleLiveClass } from '../../services/liveClassService'
import { useLiveClassRecording } from './useLiveClassRecording'

interface LiveClassRecordingLinkProps {
  liveClass: ConsoleLiveClass
  size?: 'sm' | 'md'
  shape?: 'default' | 'pill'
  /** The class's teacher or the back office: also sees a recording while it is still processing. */
  host?: boolean
}

export default function LiveClassRecordingLink({
  liveClass,
  size = 'sm',
  shape = 'default',
  host = false,
}: LiveClassRecordingLinkProps) {
  const { url, status } = useLiveClassRecording(liveClass, host)

  if (!url) return status ? <span role="status" className="text-sm text-text-secondary">{status}</span> : null

  return (
    <Button asChild size={size} shape={shape} appearance="outline">
      {/* A student watches in the page like a lesson; the teacher and back office open the file itself. */}
      {host
        ? <a href={url} target="_blank" rel="noreferrer">Xem lại</a>
        : <AppLink href={studentRoutes.liveReplay(liveClass.id)} state={replayLinkState()}>Xem lại</AppLink>}
    </Button>
  )
}
