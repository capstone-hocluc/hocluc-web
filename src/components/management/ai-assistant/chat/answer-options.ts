/** How several picked answers, and the teacher's own words with them, are sent as one message. */
const JOIN = ', '

/** The message a pick sends: the picked answers in the order the assistant gave them, then the teacher's own words. */
export function answerText(options: readonly string[], picked: ReadonlySet<string>, own = '') {
  return [...options.filter((option) => picked.has(option)), own.trim()].filter(Boolean).join(JOIN)
}

/** The answers a sent message picked, in the assistant's order; none when it says something else. */
export function pickedIn(options: readonly string[], answer: string, multiple: boolean): string[] {
  const said = answer.trim()
  if (!multiple) return options.filter((option) => option.trim() === said)
  const parts = new Set(said.split(JOIN).map((part) => part.trim()))
  return options.filter((option) => parts.has(option.trim()))
}
