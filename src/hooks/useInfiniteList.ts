import { useEffect, useEffectEvent, useState } from 'react'

type Page<T> = { content: T[]; last: boolean }

interface ListState<T> extends Page<T> {
  key: unknown
  page: number
  status: 'loading' | 'ready' | 'error'
  error: unknown
}

function initialState<T>(key: unknown): ListState<T> {
  return { key, content: [], page: 0, last: false, status: 'loading', error: null }
}

/** Loads zero-based pages. Pass a stable key for each distinct list. */
export function useInfiniteList<T>(key: unknown, loader: (page: number) => Promise<Page<T>>) {
  const [state, setState] = useState(() => initialState<T>(key))
  const [root, scrollRef] = useState<HTMLDivElement | null>(null)
  const [sentinel, sentinelRef] = useState<HTMLDivElement | null>(null)
  const loadPage = useEffectEvent(loader)

  if (!Object.is(state.key, key)) setState(initialState<T>(key))

  useEffect(() => {
    if (state.status !== 'loading') return
    let canceled = false

    async function fetchPage() {
      if (canceled) return
      try {
        const result = await loadPage(state.page)
        if (canceled) return
        setState((current) =>
          current === state
            ? {
                ...state,
                content: [...state.content, ...result.content],
                last: result.last,
                page: state.page + 1,
                status: 'ready',
              }
            : current
        )
      } catch (error) {
        if (!canceled) {
          setState((current) =>
            current === state ? { ...state, status: 'error', error } : current
          )
        }
      }
    }

    // Skip starting the request if this effect is immediately cleaned up.
    queueMicrotask(() => void fetchPage())
    return () => {
      canceled = true
    }
  }, [state])

  useEffect(() => {
    if (!root || !sentinel || state.last || state.status !== 'ready') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setState((current) => (current === state ? { ...state, status: 'loading' } : current))
        }
      },
      { root, rootMargin: '0px 0px 80px 0px' }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [root, sentinel, state])

  function retry() {
    setState((current) =>
      current.status === 'error' ? { ...current, status: 'loading', error: null } : current
    )
  }

  return {
    content: state.content,
    last: state.last,
    loading: state.status === 'loading',
    failed: state.status === 'error',
    error: state.error,
    retry,
    scrollRef,
    sentinelRef,
  }
}
