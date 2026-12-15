import { formatDuration } from '../../../lib/courseFormat'

/** "Video · 2 phút" or "Bài đọc": what a lesson is and how long it takes. */
export function lessonMeta(contentType: string, durationSeconds?: number | null): string {
  const kind = contentType === 'VIDEO' ? 'Video' : 'Bài đọc'
  return durationSeconds && durationSeconds > 0
    ? `${kind} · ${formatDuration(durationSeconds)}`
    : kind
}
