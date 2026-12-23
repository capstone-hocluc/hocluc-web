import { usePageResource } from '../../../../hooks/usePageResource'
import { safeExternalUrl } from '../../../../lib/scheduling'
import { getLiveClassRecordings } from '../../../../services/courseService'
import { getLiveClass } from '../../../../services/liveClassService'

async function loadReplay(liveClassId: string) {
  const [liveClass, recordings] = await Promise.all([getLiveClass(liveClassId), getLiveClassRecordings(liveClassId)])
  const ready = recordings.flatMap((recording) => {
    const url = recording.status === 'READY' ? safeExternalUrl(recording.recordingUrl) : null
    return url ? [{ id: recording.id, url }] : []
  })
  return { liveClass, ready, processing: recordings.some((recording) => recording.status === 'PROCESSING') }
}

/** The class and its recordings ready to play. */
export function useLiveReplay(liveClassId: string) {
  return usePageResource(() => loadReplay(liveClassId), [liveClassId])
}
