import { useCallback, useEffect, useState } from 'react'

/** Chromium's Keyboard Lock: while fullscreen, Esc and system keys reach the page; leaving takes holding Esc down. */
type KeyboardLock = { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void }
const keyboard = () => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard

/** Attempt pages on screen; fullscreen ends when the last one goes. */
let openAttempts = 0

function lockKeys() {
  void keyboard()?.lock?.().catch(() => {})
}

/**
 * Asks the browser to show the whole page fullscreen, keys locked where the browser can. Call it straight from a
 * click: browsers only allow it then. The page, not just the paper, so dialogs (rendered on <body>) stay visible.
 */
export function enterExamFullscreen(): Promise<boolean> {
  if (!document.fullscreenEnabled) return Promise.resolve(false)
  if (document.fullscreenElement) {
    lockKeys()
    return Promise.resolve(true)
  }
  return document.documentElement.requestFullscreen().then(() => {
    lockKeys()
    return true
  }, () => false)
}

/**
 * A quiz is taken fullscreen. `needed` while the attempt runs outside it (opened from a link, a reload, or the student
 * left it), so the page can hold the paper until the student goes back or leaves. A browser that has no fullscreen,
 * or refuses it, is not held. Leaving the attempt page leaves fullscreen too.
 */
export function useExamFullscreen(active: boolean) {
  const supported = document.fullscreenEnabled
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement))
  const [wasFullscreen, setWasFullscreen] = useState(fullscreen)
  const [refused, setRefused] = useState(false)

  useEffect(() => {
    if (document.fullscreenElement) lockKeys()
    const change = () => {
      const now = Boolean(document.fullscreenElement)
      setFullscreen(now)
      if (now) {
        setWasFullscreen(true)
        lockKeys()
      }
    }
    document.addEventListener('fullscreenchange', change)
    openAttempts += 1
    return () => {
      document.removeEventListener('fullscreenchange', change)
      openAttempts -= 1
      // Only once the attempt page is really gone: a remount (React's strict mode checks) keeps fullscreen.
      window.setTimeout(() => {
        if (openAttempts > 0) return
        keyboard()?.unlock?.()
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      })
    }
  }, [])

  const enter = useCallback(() => {
    void enterExamFullscreen().then((entered) => { if (!entered) setRefused(true) })
  }, [])

  return { fullscreen, wasFullscreen, needed: supported && active && !fullscreen && !refused, enter }
}
