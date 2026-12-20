import { useState } from 'react'
import type { MasterDataContent, MasterDataVersion } from '../../../services/masterDataService'
import { resolveDraftAction, type DraftAction, type ResolvedDraftAction } from './draft-action'

/**
 * Holds a change asked for on the version in use while it is copied into a draft. The draft becomes
 * the version on screen only after the version list reloads, so the change waits until that version
 * and its content are the draft's, then is handed to `onReady` once.
 */
export function useDraftAction({
  version,
  content,
  onReady,
}: {
  version: MasterDataVersion | undefined
  /** The content loaded for `version`, or null while it loads. */
  content: MasterDataContent | null
  onReady: (action: ResolvedDraftAction) => void
}) {
  const [pending, setPending] = useState<{ action: DraftAction; draftId: string | null } | null>(
    null
  )
  if (pending?.draftId && version?.id === pending.draftId && content) {
    setPending(null)
    onReady(resolveDraftAction(pending.action, content, version.version))
  }
  return {
    /** A change is waiting for the person to make or pick a draft. */
    asking: !!pending && !pending.draftId,
    queue: (action: DraftAction) => setPending({ action, draftId: null }),
    /** The draft the waiting change goes to. Does nothing when no change is waiting. */
    target: (draftId: string) =>
      setPending((current) => (current && !current.draftId ? { ...current, draftId } : current)),
    cancel: () => setPending(null),
  }
}
