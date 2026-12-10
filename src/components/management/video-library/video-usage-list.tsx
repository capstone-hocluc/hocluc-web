import type { VideoUsage } from '../../../services/videoLibraryService'

const SHOWN = 3

/** Where a library video is used, as "Khóa · Chương · Bài", right under its facts. */
export default function VideoUsageList({ usages, total }: { usages: VideoUsage[]; total: number }) {
  const rest = total - Math.min(usages.length, SHOWN)
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-sm text-text-secondary">
      {usages.slice(0, SHOWN).map((usage) => (
        <li key={usage.lessonVideoId} className="break-words">
          <span className="font-medium text-text-primary">
            {usage.courseTitle ?? 'Khóa đã xóa'}
          </span>
          {usage.chapterTitle ? ` · ${usage.chapterTitle}` : ''} · {usage.lessonTitle}
        </li>
      ))}
      {rest > 0 && <li className="text-text-tertiary">và {rest} bài khác</li>}
    </ul>
  )
}
