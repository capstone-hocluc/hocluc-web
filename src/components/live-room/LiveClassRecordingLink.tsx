import Button from '../ui/Button'
import type { ConsoleLiveClass } from '../../services/liveClassService'
import { useLiveClassRecording } from './useLiveClassRecording'

interface LiveClassRecordingLinkProps {
  liveClass: ConsoleLiveClass
  size?: 'sm' | 'md'
  shape?: 'default' | 'pill'
  teacher?: boolean
}

export default function LiveClassRecordingLink({
  liveClass,
  size = 'sm',
  shape = 'default',
  teacher = false,
}: LiveClassRecordingLinkProps) {
  const { url, status } = useLiveClassRecording(liveClass, teacher)

  if (!url) return status ? <span role="status" className="text-sm text-text-secondary">{status}</span> : null

  return (
    <Button asChild size={size} shape={shape} appearance="outline">
      <a href={url} target="_blank" rel="noreferrer">Xem lại</a>
    </Button>
  )
}
