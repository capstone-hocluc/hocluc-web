/** A run of words of one side, and whether the other side lacks it. */
export interface DiffPiece {
  text: string
  changed: boolean
}

// A formula between $…$ is one word, so a change inside it marks the whole formula and it still renders. Each word
// carries the spaces after it.
const WORDS = /\$\$[\s\S]*?\$\$\s*|\$[^$\n]*\$\s*|[^\s$]+\s*|\$\s*|\s+/g
// Beyond this many word pairs the two texts are only marked as wholly different.
const MAX_PAIRS = 250_000

function words(text: string): string[] {
  return text.match(WORDS) ?? []
}

function merge(pieces: DiffPiece[]): DiffPiece[] {
  const out: DiffPiece[] = []
  for (const piece of pieces) {
    const last = out.at(-1)
    if (last && last.changed === piece.changed) last.text += piece.text
    else out.push({ ...piece })
  }
  return out
}

/**
 * What two versions of a text have in common, word by word: each side's words, those the other side does not have
 * marked changed (removed on the first side, added on the second).
 */
export function wordDiff(before: string, after: string): { before: DiffPiece[]; after: DiffPiece[] } {
  const a = words(before)
  const b = words(after)
  const key = (word: string) => word.trim()
  if (a.length * b.length > MAX_PAIRS) {
    const same = before.trim() === after.trim()
    return { before: [{ text: before, changed: !same }], after: [{ text: after, changed: !same }] }
  }
  // Longest common subsequence of the words, from the end, so the walk below goes forward.
  const common: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i][j] = key(a[i]) === key(b[j]) ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1])
    }
  }
  const left: DiffPiece[] = []
  const right: DiffPiece[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (key(a[i]) === key(b[j])) {
      left.push({ text: a[i++], changed: false })
      right.push({ text: b[j++], changed: false })
    } else if (common[i + 1][j] >= common[i][j + 1]) {
      left.push({ text: a[i++], changed: true })
    } else {
      right.push({ text: b[j++], changed: true })
    }
  }
  while (i < a.length) left.push({ text: a[i++], changed: true })
  while (j < b.length) right.push({ text: b[j++], changed: true })
  // A run of spaces alone is no change worth marking.
  const quiet = (piece: DiffPiece) => ({ ...piece, changed: piece.changed && piece.text.trim() !== '' })
  return { before: merge(left.map(quiet)), after: merge(right.map(quiet)) }
}
