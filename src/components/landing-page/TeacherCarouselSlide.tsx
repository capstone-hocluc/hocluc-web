import { memo, useEffect, useRef } from 'react'
import type { FeaturedTeacher } from '../../services/teacherService'
import Icon from './Icon'
import LandingLink from './LandingLink'
import TeacherAvatar from './TeacherAvatar'
import TeacherCoursesFlyout, { type FlyoutSide } from './TeacherCoursesFlyout'
import TeacherStageArt from './TeacherStageArt'
import { teacherPrimarySubject } from './teacher-showcase-helpers'

interface TeacherCarouselSlideProps {
  teacher: FeaturedTeacher
  open: boolean
  side: FlyoutSide
  onOpen: (teacherId: string, side: FlyoutSide) => void
  onClose: (teacherId: string) => void
}

// The flyout covers the next card on the right; a card in the right half of the carousel opens it to
// the left, and when only one card fits (phones) it covers the card itself. Halves rather than exact
// edges, so a card hovered while the carousel is still sliding picks the side it will settle on.
function measureSide(slide: HTMLElement): FlyoutSide {
  const viewport = slide.closest('.teacher-carousel-viewport')
  if (!viewport) return 'over'
  const gap = parseFloat(getComputedStyle(slide.parentElement ?? slide).columnGap) || 0
  const own = slide.getBoundingClientRect()
  const room = viewport.getBoundingClientRect()
  if (room.width < own.width * 2 + gap - 2) return 'over'
  return own.left + own.width / 2 <= room.left + room.width / 2 ? 'right' : 'left'
}

/** A pointer passing over a card on its way elsewhere does not open its courses. */
const HOVER_OPEN_MS = 140

function TeacherCarouselSlide({ teacher, open, side, onOpen, onClose }: TeacherCarouselSlideProps) {
  const ref = useRef<HTMLDivElement>(null)
  const subject = teacherPrimarySubject(teacher)
  const flyoutId = `teacher-courses-${teacher.id}`
  const hasCourses = teacher.courses.length > 0
  // Only a name under the photo: the card is short, so its courses list takes the whole panel.
  const brief = !teacher.bio && teacher.highlights.length === 0
  const hoverTimer = useRef(0)
  const openHere = () => ref.current && onOpen(teacher.id, measureSide(ref.current))
  const close = () => onClose(teacher.id)

  useEffect(() => () => window.clearTimeout(hoverTimer.current), [])

  return (
    <div
      ref={ref}
      className="teacher-slide"
      data-teacher-slide={teacher.id}
      data-open={open}
      data-brief={brief}
      style={{ '--subject-tone': subject.tone, '--subject-soft': subject.soft } as React.CSSProperties}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse' || !hasCourses) return
        window.clearTimeout(hoverTimer.current)
        hoverTimer.current = window.setTimeout(openHere, HOVER_OPEN_MS)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse') return
        window.clearTimeout(hoverTimer.current)
        if (open) close()
      }}
    >
      <article
        className="teacher-carousel-card"
        onClick={(event) => {
          // A mouse opens the courses on hover; a tap on the card opens or closes them.
          if (!hasCourses || (event.nativeEvent as PointerEvent).pointerType === 'mouse') return
          if (open) close()
          else openHere()
        }}
      >
        <div className="teacher-carousel-stage">
          <TeacherStageArt subject={subject} />
          <span className="teacher-subject-pill" style={{ color: subject.tone }}>
            {subject.short}
          </span>
          {teacher.portraitUrl ? (
            <TeacherAvatar teacher={teacher} mode="portrait" className="teacher-carousel-portrait" />
          ) : (
            // A square profile photo, not a cut-out: framed as a round medallion instead of a pasted box.
            <TeacherAvatar teacher={teacher} mode="avatar" className="teacher-carousel-medallion" />
          )}
        </div>
        <div className="teacher-carousel-body">
          <div className="teacher-card-head">
            <h3>{teacher.name}</h3>
            {teacher.title && <p className="teacher-title">{teacher.title}</p>}
          </div>
          {teacher.bio && <p className="teacher-bio line-clamp-3">{teacher.bio}</p>}
          {teacher.highlights.length > 0 && (
            <ul className="teacher-highlights">
              {teacher.highlights.slice(0, 3).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          <div className="mt-auto pt-1">
            <LandingLink
              href={`/teachers/${encodeURIComponent(teacher.id)}`}
              onClick={(event) => event.stopPropagation()}
              className="text-link inline-flex items-center gap-1.5 text-sm font-semibold"
            >
              Xem hồ sơ <Icon name="arrow-right" />
            </LandingLink>
          </div>
          {hasCourses && (
            // Not shown: the card opens on hover or tap; this keeps it reachable by keyboard and screen readers.
            <button
              type="button"
              className="sr-only"
              aria-expanded={open}
              aria-controls={flyoutId}
              onClick={(event) => {
                event.stopPropagation()
                if (open) close()
                else openHere()
              }}
            >
              Khóa học của {teacher.name}
            </button>
          )}
        </div>
      </article>
      {hasCourses && (
        <TeacherCoursesFlyout id={flyoutId} teacher={teacher} open={open} side={side} />
      )}
    </div>
  )
}

export default memo(TeacherCarouselSlide)
