export function formatTimeSpent(seconds: number | null | undefined) {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '—'

  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remainder = total % 60
  if (hours) return minutes ? `${hours} giờ ${minutes} phút` : `${hours} giờ`
  if (!minutes) return `${remainder} giây`
  return `${minutes} phút ${remainder} giây`
}
