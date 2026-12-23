import { useRef, useState } from 'react'
import Button from '../../../ui/Button'
import Notice from '../../../ui/Notice'
import LessonVideoPlayer from '../../../lesson/video-player/lesson-video-player'
import { safeExternalUrl } from '../../../../lib/scheduling'
import { getLiveClassRecordings } from '../../../../services/courseService'

interface Props {
  liveClassId: string
  title: string
  recordings: { id: string; url: string }[]
}

const ignore = () => {}

/** The class's recordings in the lesson player, one part at a time. */
export default function LiveReplayPlayer({ liveClassId, title, recordings }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [items, setItems] = useState(recordings)
  const [selectedId, setSelectedId] = useState(recordings[0].id)
  const [resigned, setResigned] = useState<string[]>([])
  const [broken, setBroken] = useState<string[]>([])
  const selected = items.find((recording) => recording.id === selectedId) ?? items[0]

  // A signed link expires while the page stays open: ask for a fresh one once, then give up on that part.
  const handleError = async () => {
    const id = selected.id
    if (resigned.includes(id)) {
      setBroken((previous) => [...previous, id])
      return
    }
    setResigned((previous) => [...previous, id])
    try {
      const fresh = await getLiveClassRecordings(liveClassId)
      const recording = fresh.find((item) => item.id === id && item.status === 'READY')
      const url = safeExternalUrl(recording?.recordingUrl)
      if (url) setItems((list) => list.map((item) => (item.id === id ? { ...item, url } : item)))
      else setBroken((previous) => [...previous, id])
    } catch {
      setBroken((previous) => [...previous, id])
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Video bản ghi">
      {items.length > 1 && (
        <div className="flex flex-wrap gap-2" aria-label="Chọn phần bản ghi">
          {items.map((recording, index) => (
            <Button key={recording.id} size="sm" variant="primary" appearance={recording.id === selected.id ? 'fill' : 'outline'}
              aria-pressed={recording.id === selected.id} onClick={() => setSelectedId(recording.id)}>
              Phần {index + 1}
            </Button>
          ))}
        </div>
      )}
      {broken.includes(selected.id)
        ? <Notice tone="warning">Không phát được bản ghi này.</Notice>
        : <LessonVideoPlayer key={selected.url} src={selected.url} title={title} videoRef={videoRef}
            onRateChange={ignore} onLoadedMetadata={ignore} onError={() => void handleError()} onTimeUpdate={ignore} onPause={ignore} />}
    </section>
  )
}
