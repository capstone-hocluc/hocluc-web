import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import AppLink from '../../landing-page/AppLink'
import Button from '../../ui/Button'
import { CalendarDays, ChevronLeft, ChevronRight, Menu } from '../../console/icons'
import { DropdownField } from '../../ui/DropdownField'
import LiveClassActions from '../live/LiveClassActions'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import {
  dateKeyOfInstant, formatDdMm, formatTimeRangeFromInstants, fullDayLabel, liveClassStatusLabel, holdsLiveSeat,
} from '../../../lib/liveScheduleFormat'
import { addLocalDays, localToday, startOfLocalWeek } from '../../../lib/scheduling'
import { useStudentPeriodSchedule } from '../../../hooks/useStudentSchedule'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getMyCourses } from '../../../services/courseService'
import styles from './StudentAgendaCard.module.css'

interface Props {
  tab: 'upcoming' | 'past'
  onTabChange: (tab: 'upcoming' | 'past') => void
  upcoming: ConsoleLiveClass[]
  past: ConsoleLiveClass[]
  onChanged?: () => void
}

const GENERAL_SCHEDULE = 'general-practice'
type Tone = 'completed' | 'cancelled' | 'absent' | 'live' | 'unbooked' | 'booked'
const tones: { id: Tone; label: string }[] = [
  { id: 'completed', label: 'Đã kết thúc' }, { id: 'cancelled', label: 'Đã hủy' },
  { id: 'absent', label: 'Giảng viên vắng' }, { id: 'live', label: 'Đang diễn ra' },
  { id: 'unbooked', label: 'Chưa đăng ký' }, { id: 'booked', label: 'Đã đăng ký' },
]

function toneFor(item: ConsoleLiveClass): Tone {
  if (item.status === 'CANCELLED') return 'cancelled'
  if (item.status === 'COMPLETED') return holdsLiveSeat(item) ? 'completed' : 'unbooked'
  if (item.status === 'TEACHER_ABSENT') return 'absent'
  if (item.status === 'LIVE') return 'live'
  return holdsLiveSeat(item) ? 'booked' : 'unbooked'
}

// Measure the first N cards so the next card never pushes the page down.
function LimitedList({ limit, children, count, label }: {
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

function ClassRow({ item, onChanged, compact = false }: {
  item: ConsoleLiveClass; onChanged: () => void; compact?: boolean
}) {
  const tone = toneFor(item)
  return <article className={`${styles.classCard} ${styles[tone]} ${compact ? styles.compact : styles.listCard}`}>
    <div className={styles.cardInfo}>
      <div className={styles.cardMeta}>
        <span className="font-semibold">{formatTimeRangeFromInstants(item.startTime, item.endTime)}</span>
        <span className={styles.status}>{item.status === 'SCHEDULED'
          ? tones.find(t => t.id === tone)?.label : liveClassStatusLabel(item.status)}</span>
      </div>
      <h3 className={styles.title} title={item.title}>{item.title}</h3>
      {item.courseTitle && !compact && <p className={styles.detail} title={item.courseTitle}>{item.courseTitle}</p>}
      {(item.instructorName || item.teacherName) && (
        <p className={styles.detail}>
          {item.teacherId ? (
            <AppLink
              href={`/teachers/${encodeURIComponent(item.teacherId)}`}
              className="font-medium text-primary-text hover:underline"
            >
              {item.instructorName || item.teacherName}
            </AppLink>
          ) : (
            item.instructorName || item.teacherName
          )}
        </p>
      )}
    </div>
    <div className={styles.actions}>
      <LiveClassActions liveClass={item} shape="pill" onChanged={onChanged} />
    </div>
  </article>
}

export default function StudentAgendaCard({ tab, onTabChange, upcoming, past, onChanged }: Props) {
  const today = localToday()
  const [view, setView] = useState<'list' | 'week'>('week')
  const [anchor, setAnchor] = useState(today)
  const [course, setCourse] = useState('')
  const start = startOfLocalWeek(anchor)
  const end = addLocalDays(start, 7)
  const resource = useStudentPeriodSchedule(start, end, view === 'week')
  const enrollments = useScheduleResource('student-schedule-enrollments', async () => (await getMyCourses()).data ?? [])
  const courses = useMemo(() => {
    const options = new Map<string, string>()
    for (const enrollment of enrollments.data ?? []) options.set(enrollment.course.id, enrollment.course.title)
    return [...options].sort((a, b) => a[1].localeCompare(b[1], 'vi'))
  }, [enrollments.data])
  const list = (view === 'week' ? resource.data ?? [] : tab === 'upcoming' ? upcoming : past).filter(item => course === GENERAL_SCHEDULE ? !item.courseId
    : course ? item.courseId === course : true)
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
  const grouped = new Map<string, ConsoleLiveClass[]>()
  for (const item of list) {
    const day = dateKeyOfInstant(item.startTime)
    grouped.set(day, [...(grouped.get(day) ?? []), item])
  }
  const days = Array.from({ length: 7 }, (_, i) => addLocalDays(start, i))
  const move = (amount: number) => setAnchor(addLocalDays(start, amount * 7))
  const refresh = () => { onChanged?.(); resource.reload() }
  return <section className="min-w-0 rounded-2xl border border-line-card bg-surface-elevated p-4 sm:p-5" aria-label="Lịch học của bạn">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
      <div className="flex flex-wrap items-center gap-2">
        {view === 'list' ? <div role="group" aria-label="Thời gian" className="flex gap-1">
          {(['upcoming', 'past'] as const).map(value => <Button key={value} size="sm" shape="pill" appearance={tab === value ? 'outline' : 'ghost'} aria-pressed={tab === value} onClick={() => onTabChange(value)}>{value === 'upcoming' ? 'Sắp tới' : 'Đã kết thúc'}</Button>)}
        </div> : <>
        <Button size="sm" shape="pill" appearance="outline" aria-label="Khoảng trước" onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
        <span className="text-sm font-semibold text-text-heading">{formatDdMm(start)} – {formatDdMm(addLocalDays(end, -1))}</span>
        <Button size="sm" shape="pill" appearance="outline" aria-label="Khoảng sau" onClick={() => move(1)}><ChevronRight size={16} /></Button>
        <Button size="sm" shape="pill" appearance="ghost" onClick={() => setAnchor(today)}>Hiện tại</Button>
        </>}
      </div>
      <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
      <DropdownField ariaLabel="Lọc theo khóa học" value={course || 'all'} isSearchable
        className="w-full sm:w-[280px]" onChange={value => setCourse(value === 'all' ? '' : value ?? '')}
        options={[{ id: 'all', label: 'Tất cả lịch học' }, { id: GENERAL_SCHEDULE, label: 'Luyện tập chung' },
          ...courses.map(([id, label]) => ({ id, label }))]} />
      <div role="group" aria-label="Chế độ hiển thị" className="flex gap-1 rounded-full bg-surface-brand p-1">
        <Button size="sm" shape="pill" appearance={view === 'week' ? 'fill' : 'ghost'} aria-pressed={view === 'week'} onClick={() => setView('week')}><CalendarDays size={16} /> Lịch tuần</Button>
        <Button size="sm" shape="pill" appearance={view === 'list' ? 'fill' : 'ghost'} aria-pressed={view === 'list'} onClick={() => setView('list')}><Menu size={16} /> Danh sách</Button>
      </div>
      </div>
    </div>
    {resource.status === 'loading' ? <p className="py-5 text-sm text-text-secondary">Đang tải lịch học...</p>
      : view === 'week' && resource.status !== 'ready' ? <p role="alert" className="py-4 text-sm text-text-secondary">Không tải được lịch học. <button className="underline" onClick={resource.reload}>Thử lại</button></p>
      : view === 'week' ? <div className={styles.weekScroll}>
        <div className={styles.weekGrid}>
          {days.map(day => {
            const items = grouped.get(day) ?? []
            return <section key={day} className={`${styles.dayColumn} min-w-0 rounded-xl border p-2 ${day === today ? 'border-primary/50 bg-surface-brand' : 'border-line bg-surface'}`}>
              <h3 className="mb-2 text-xs font-semibold text-text-heading">{fullDayLabel(day)} · {formatDdMm(day)} {day === today && <span className="text-primary-text">· Hôm nay</span>}</h3>
              {items.length ? <LimitedList limit={3} count={items.length} label={`Lịch ${fullDayLabel(day)}`}>
                {items.map(item => <ClassRow key={item.id} item={item} onChanged={refresh} compact />)}
              </LimitedList> : <p className="text-xs text-text-secondary">Không có buổi học</p>}
            </section>
          })}
        </div>
      </div> : list.length ? <LimitedList key={`${tab}-${course}`} limit={5} count={list.length} label="Danh sách buổi học">
        {Array.from(grouped.entries()).flatMap(([day, items]) => items.map((item, index) => <div key={item.id}>
          {index === 0 && <h3 className="mb-2 mt-2 text-sm font-semibold text-text-heading">{day === today ? 'Hôm nay' : fullDayLabel(day)} · {formatDdMm(day)}</h3>}
          <ClassRow item={item} onChanged={refresh} />
        </div>))}
      </LimitedList> : <p className="py-4 text-sm text-text-secondary">Chưa có buổi học phù hợp trong khoảng này.</p>}
  </section>
}
