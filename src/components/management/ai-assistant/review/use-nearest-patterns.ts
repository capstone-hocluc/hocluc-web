import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../../lib/errors'
import { getNearestAiPatterns, type AiPatternChoices } from '../../../../services/aiAssistantService'

/** Each lookup is a call of the labelling model, so one question is looked up once until its words change. */
const lookups = new Map<string, Promise<AiPatternChoices>>()

function lookUp(key: string, conversationId: string, itemId: string) {
  const known = lookups.get(key)
  if (known) return known
  const lookup = getNearestAiPatterns(conversationId, itemId)
  lookups.set(key, lookup)
  lookup.catch(() => lookups.delete(key))
  return lookup
}

type Found = { key: string; choices: AiPatternChoices | null; error: string | null }

/** The patterns of the label set a draft question is closest to. `words`: what it says now. */
export function useNearestPatterns(conversationId: string, itemId: string, words: string) {
  const [attempt, setAttempt] = useState(0)
  const [found, setFound] = useState<Found | null>(null)
  const key = `${conversationId}:${itemId}:${words}`

  useEffect(() => {
    let active = true
    lookUp(key, conversationId, itemId).then(
      (choices) => active && setFound({ key, choices, error: null }),
      (error: unknown) => active && setFound({ key, choices: null, error: getErrorMessage(error) })
    )
    return () => {
      active = false
    }
  }, [key, conversationId, itemId, attempt])

  const current = found?.key === key ? found : null
  return {
    choices: current?.choices ?? null,
    error: current?.error ?? null,
    retry: () => {
      setFound(null)
      setAttempt((count) => count + 1)
    },
  }
}
