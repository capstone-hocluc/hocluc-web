const fullDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })
const clock = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' })

export function chatDay(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : fullDate.format(date)
}

/** When a conversation last moved, short enough for a list row: the time today, "Hôm qua", else day/month. */
export function chatRowTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const startOf = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()
  const daysAgo = Math.round((startOf(new Date()) - startOf(date)) / 86_400_000)
  if (daysAgo === 0) return clock.format(date)
  if (daysAgo === 1) return 'Hôm qua'
  const two = (part: number) => String(part).padStart(2, '0')
  const dayMonth = `${two(date.getDate())}/${two(date.getMonth() + 1)}`
  return date.getFullYear() === new Date().getFullYear() ? dayMonth : `${dayMonth}/${date.getFullYear()}`
}

/** The time a message was sent, as shown under its bubble. */
export function chatClock(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : clock.format(date)
}

/** Whether a message opens a new day in the transcript, which is where its day separator goes. */
export function startsNewDay(messages: { createdAt: string }[], index: number) {
  return index === 0 || chatDay(messages[index].createdAt) !== chatDay(messages[index - 1].createdAt)
}

/**
 * Whether a message opens a run from one sender: the sender's name is written over the first of their messages,
 * not over each one. A reader never sees their own name, and a new day starts a run again.
 */
export function startsSenderRun(
  messages: { senderId: string; createdAt: string }[],
  index: number,
  currentUserId: string
) {
  const message = messages[index]
  return (
    message.senderId !== currentUserId &&
    (startsNewDay(messages, index) || messages[index - 1].senderId !== message.senderId)
  )
}

/** The dot that stands for a request's state in a chat list, its filters and the conversation header. */
export const chatStatusDot = {
  OPEN: 'bg-warning-500',
  IN_PROGRESS: 'bg-brand-500',
  RESOLVED: 'bg-success-500',
} as const
