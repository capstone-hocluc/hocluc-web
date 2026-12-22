import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Keep whole rows visible even when their text wraps at different widths. */
export default function CountLimitedScroll({ children, count, rowSelector, label }: {
  children: ReactNode
  count: number
  rowSelector: string
  label: string
}) {
  const content = useRef<HTMLDivElement>(null)
  const [maxHeight, setMaxHeight] = useState<number>()
  useLayoutEffect(() => {
    const element = content.current
    if (!element) return
    const measure = () => {
      const rows = element.querySelectorAll<HTMLElement>(rowSelector)
      const height = rows.length > count
        ? Math.ceil(rows[count - 1].getBoundingClientRect().bottom - element.getBoundingClientRect().top)
        : undefined
      setMaxHeight(height)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [count, rowSelector])
  return (
    <div className="overflow-y-auto overscroll-y-contain" style={{ maxHeight }}
      role={maxHeight ? 'region' : undefined} aria-label={maxHeight ? label : undefined} tabIndex={maxHeight ? 0 : undefined}>
      <div ref={content}>{children}</div>
    </div>
  )
}
