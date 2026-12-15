import { useCallback, useEffect, useRef, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import Autoplay from 'embla-carousel-autoplay'
import type { FeaturedTeacher } from '../../services/teacherService'
import TeacherCarouselSlide from './TeacherCarouselSlide'
import type { FlyoutSide } from './TeacherCoursesFlyout'

/** How long one page of teachers stays before the carousel moves on. */
const PAGE_MS = 4000

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Pages of teacher cards that move on by themselves every few seconds. Hovering the carousel or
// opening a teacher's courses holds the page; the active dot fills up while the page is timed.
export default function TeachersCarousel({ teachers }: { teachers: FeaturedTeacher[] }) {
  const [plugins] = useState(() =>
    prefersReducedMotion()
      ? []
      : [Autoplay({ delay: PAGE_MS, stopOnInteraction: false, stopOnFocusIn: true, stopOnMouseEnter: false })]
  )
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { align: 'start', loop: true, slidesToScroll: 'auto', duration: 34, inViewThreshold: 0.6 },
    plugins
  )
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [snapCount, setSnapCount] = useState(() => Math.max(1, Math.ceil(teachers.length / 3)))
  const [inView, setInView] = useState<number[]>([0, 1, 2])
  // The last card opened keeps its side after closing, so its flyout folds back the way it came.
  const [flyout, setFlyout] = useState<{ id: string; side: FlyoutSide; open: boolean } | null>(null)
  const opened = flyout?.open ? flyout : null
  const close = useCallback(() => setFlyout((prev) => (prev?.open ? { ...prev, open: false } : prev)), [])
  const [timer, setTimer] = useState({ key: 0, running: false })
  const hovering = useRef(false)

  const sync = useCallback(() => {
    if (!emblaApi) return
    setSelectedIndex(emblaApi.selectedScrollSnap())
    setSnapCount(emblaApi.scrollSnapList().length)
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    const onInView = () => setInView(emblaApi.slidesInView())
    const onSelect = () => {
      sync()
      close()
    }
    const onTimerSet = () => setTimer((prev) => ({ key: prev.key + 1, running: true }))
    const onTimerStopped = () => setTimer((prev) => ({ ...prev, running: false }))
    emblaApi
      .on('init', sync)
      .on('reInit', sync)
      .on('select', onSelect)
      .on('slidesInView', onInView)
      .on('autoplay:timerset', onTimerSet)
      .on('autoplay:timerstopped', onTimerStopped)
    return () => {
      emblaApi
        .off('init', sync)
        .off('reInit', sync)
        .off('select', onSelect)
        .off('slidesInView', onInView)
        .off('autoplay:timerset', onTimerSet)
        .off('autoplay:timerstopped', onTimerStopped)
    }
  }, [emblaApi, sync, close])

  // Hold the page while the pointer is over the carousel or a teacher's courses are open.
  useEffect(() => {
    const autoplay = emblaApi?.plugins().autoplay
    if (!autoplay) return
    if (opened || hovering.current) autoplay.stop()
    else autoplay.play()
  }, [emblaApi, opened])

  // A tap outside the open card or Escape closes its courses.
  useEffect(() => {
    if (!opened) return
    const onPointerDown = (event: PointerEvent) => {
      const slide = (event.target as Element | null)?.closest?.('[data-teacher-slide]')
      if (slide?.getAttribute('data-teacher-slide') !== opened.id) close()
    }
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && close()
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [opened, close])

  const setHovering = (value: boolean) => {
    hovering.current = value
    const autoplay = emblaApi?.plugins().autoplay
    if (!autoplay) return
    if (value) autoplay.stop()
    else if (!opened) autoplay.play()
  }

  return (
    <div
      className="teacher-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Đội ngũ giáo viên"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <div className="teacher-carousel-viewport" ref={emblaRef}>
        <div className="teacher-carousel-track">
          {teachers.map((teacher, index) => (
            <TeacherCarouselSlide
              key={teacher.id}
              teacher={teacher}
              open={opened?.id === teacher.id}
              side={flyout?.id === teacher.id ? flyout.side : 'right'}
              inView={inView.includes(index)}
              onOpen={(side) => setFlyout({ id: teacher.id, side, open: true })}
              onClose={() => setFlyout((prev) => (prev?.id === teacher.id ? { ...prev, open: false } : prev))}
            />
          ))}
        </div>
      </div>

      <div className="teacher-carousel-controls">
        <button
          type="button"
          className="teacher-nav-btn"
          aria-label="Xem giáo viên trước"
          onClick={() => emblaApi?.scrollPrev()}
        >
          <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div className="teacher-carousel-dots" role="group" aria-label="Trang danh sách giáo viên">
          {Array.from({ length: snapCount }, (_, index) => {
            const current = index === selectedIndex
            return (
              <button
                key={index}
                type="button"
                className="teacher-dot-btn"
                aria-label={`Trang ${index + 1}`}
                aria-current={current ? 'true' : undefined}
                onClick={() => emblaApi?.scrollTo(index)}
              >
                <span>
                  {current && (
                    <i
                      key={timer.key}
                      data-running={timer.running}
                      style={{ animationDuration: `${PAGE_MS}ms` }}
                    />
                  )}
                </span>
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="teacher-nav-btn"
          aria-label="Xem giáo viên tiếp theo"
          onClick={() => emblaApi?.scrollNext()}
        >
          <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
    </div>
  )
}
