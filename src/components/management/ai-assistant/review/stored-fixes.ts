import { accessTokenIdentity } from '../../../../lib/api'

/** A fix the teacher approved while the assistant was busy, waiting for its turn. */
export interface QueuedFix {
  conversationId: string
  itemId: string
  /** The number the question had when it was approved, to name it by once it is gone. */
  number: number
  note: string
  /** The question's words when it was approved: a question written anew since is no longer the one approved. */
  words: string
}

export const FIXES_KEY = 'hocluc.aiAssistant.reviewFixes'

const isFix = (value: unknown): value is QueuedFix => {
  const fix = value as Partial<QueuedFix> | null
  return (
    typeof fix?.conversationId === 'string' &&
    typeof fix.itemId === 'string' &&
    typeof fix.number === 'number' &&
    typeof fix.note === 'string' &&
    typeof fix.words === 'string'
  )
}

/** The waiting fixes the signed-in person left in this browser; another account's are never shown, and go. */
export function readFixes(): readonly QueuedFix[] {
  try {
    const stored = JSON.parse(localStorage.getItem(FIXES_KEY) ?? 'null') as { owner?: unknown; fixes?: unknown } | null
    if (!stored) return []
    const owner = accessTokenIdentity()
    if (!owner) return []
    if (stored.owner === owner && Array.isArray(stored.fixes)) return stored.fixes.filter(isFix)
    localStorage.removeItem(FIXES_KEY)
  } catch {
    // Unreadable: nothing waits.
  }
  return []
}

export function writeFixes(fixes: readonly QueuedFix[]) {
  const owner = accessTokenIdentity()
  if (!owner) return
  try {
    if (fixes.length === 0) localStorage.removeItem(FIXES_KEY)
    else localStorage.setItem(FIXES_KEY, JSON.stringify({ owner, fixes }))
  } catch {
    // Not kept past a reload; this visit still sends them.
  }
}
