import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

// Measure the first N cards so the next card never pushes the page down.
export default function LimitedList({ limit, children, count, label }: {
  limit: number; children: ReactNode[]; count: number; label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>()
  useLayoutEffect(() => {
    const container = ref.current
    if (!container || count <= limit) { setHeight(undefined); return }
    const first = container.children[0] as HTMLElement | undefined
    const last = container.children[limit - 1] as HTMLElement | undefined
    if (!first || !last) return
    const measure = () => setHeight(Math.ceil(last.getBoundingClientRect().bottom - first.getBoundingClientRect().top))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(first)
    observer.observe(last)
    observer.observe(container)
    return () => observer.disconnect()
  }, [count, limit])
  return <div ref={ref} className="flex flex-col gap-2 overflow-y-auto overscroll-contain pr-1"
    style={height ? { maxHeight: height } : undefined} tabIndex={count > limit ? 0 : undefined} aria-label={label}>
    {children}
  </div>
}
