import Button from '../../ui/Button'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { useLiveClassRecording } from './useLiveClassRecording'

interface LiveClassRecordingLinkProps {
  liveClass: ConsoleLiveClass
  size?: 'sm' | 'md'
  shape?: 'default' | 'pill'
}

/** The replay of a finished class, open to everyone who can join the course's classes. */
export default function LiveClassRecordingLink({
  liveClass,
  size = 'sm',
  shape = 'default',
}: LiveClassRecordingLinkProps) {
  const recording = useLiveClassRecording(liveClass)

  if (!recording.wanted || !recording.url) return null

  return (
    <Button asChild size={size} shape={shape} appearance="outline">
      <a href={recording.url} target="_blank" rel="noreferrer">
        Xem lại
      </a>
    </Button>
  )
}
