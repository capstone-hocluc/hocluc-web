/** How many required fields a tab of the course form still lacks; nothing once it is complete. */
export default function CourseStageBadge({ missing }: { missing: number }) {
  if (missing === 0) return null
  return (
    <span
      className="rounded-full bg-badge-warning-background px-2 py-0.5 text-xs font-semibold text-badge-warning-text"
      aria-label={`còn thiếu ${missing}`}
    >
      {missing}
    </span>
  )
}
