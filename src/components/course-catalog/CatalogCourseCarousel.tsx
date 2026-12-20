import { Children, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from '../console/icons'
import styles from './CatalogCourseCarousel.module.css'

/** A row of course cards, with one viewport-sized step per arrow press. */
export default function CatalogCourseCarousel({ title, children }: { title: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ overflow: false, start: true, end: true })
  const cards = Children.toArray(children)

  useEffect(() => {
    const el = track.current
    if (!el) return
    const update = () => {
      const overflow = el.scrollWidth > el.clientWidth + 1
      const start = el.scrollLeft <= 1
      const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 1
      setEdges(previous => previous.overflow === overflow && previous.start === start && previous.end === end
        ? previous : { overflow, start, end })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    el.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); el.removeEventListener('scroll', update) }
  }, [cards.length])

  const move = (direction: -1 | 1) => {
    const el = track.current
    if (!el) return
    const first = el.firstElementChild as HTMLElement | null
    if (!first) return
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0
    const step = first.getBoundingClientRect().width + gap
    const visible = Math.max(1, Math.round((el.clientWidth + gap) / step))
    const index = Math.max(0, Math.round(el.scrollLeft / step) + direction * visible)
    el.scrollTo({ left: index * step, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  return <section className={styles.section} aria-label={title}>
    <div className={styles.header}>
      <h2>{title}</h2>
      {edges.overflow && <div className={styles.actions}>
        <button type="button" aria-label={`Xem ${title} trước`} disabled={edges.start} onClick={() => move(-1)}><ChevronLeft size={20} /></button>
        <button type="button" aria-label={`Xem ${title} tiếp theo`} disabled={edges.end} onClick={() => move(1)}><ChevronRight size={20} /></button>
      </div>}
    </div>
    <div ref={track} className={styles.track} tabIndex={edges.overflow ? 0 : undefined} aria-label={`Danh sách ${title}`} role="region">
      {cards.map((card, index) => <div className={styles.item} key={typeof card === 'object' && card && 'key' in card ? String(card.key) : index}>{card}</div>)}
    </div>
  </section>
}
