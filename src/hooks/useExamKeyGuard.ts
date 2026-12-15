import { useEffect, useLayoutEffect, useRef } from 'react'
import { showInfoToast } from '../lib/toastBus'

/** F12 and the shortcuts that open developer tools, show the page source, save or print the page. */
function lockedKey(event: KeyboardEvent) {
  if (event.key === 'F12') return true
  if (!event.ctrlKey && !event.metaKey) return false
  const key = event.key.toUpperCase()
  return event.shiftKey ? ['I', 'J', 'C', 'K'].includes(key) : ['U', 'S', 'P'].includes(key)
}

/**
 * While a quiz is taken: developer-tool and save/print shortcuts and the right-click menu do nothing, and Esc (which a
 * fullscreen page with locked keys receives) asks before leaving instead of leaving. `onEscape` is not called while a
 * dialog is open, since there Esc closes the dialog. Deters only: the browser's own menu still reaches its tools.
 */
export function useExamKeyGuard(active: boolean, dialogOpen: boolean, onEscape: () => void) {
  const latest = useRef({ dialogOpen, onEscape })
  useLayoutEffect(() => { latest.current = { dialogOpen, onEscape } })

  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (lockedKey(event)) {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!event.repeat) showInfoToast('Phím này bị khóa trong lúc làm bài.')
        return
      }
      if (event.key === 'Escape' && !event.repeat && !latest.current.dialogOpen) {
        event.preventDefault()
        latest.current.onEscape()
      }
    }
    const onMenu = (event: MouseEvent) => event.preventDefault()
    // Capture on window: before the page's own handlers and before any dialog sees the key.
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('contextmenu', onMenu, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('contextmenu', onMenu, true)
    }
  }, [active])
}
