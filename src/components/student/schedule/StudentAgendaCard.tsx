import { useMemo, useState } from 'react'
import ClassRow from './ClassRow'
import LimitedList from './LimitedList'
import ClassTile from './ClassTile'
import Skeleton from '../../ui/Skeleton'
import Button from '../../ui/Button'
import { ChevronLeft, ChevronRight } from '../../console/icons'
import { DropdownField } from '../../ui/DropdownField'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import {
  dateKeyOfInstant, formatDdMm, fullDayLabel,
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
export default function StudentAgendaCard({ tab, onTabChange, upcoming, past, onChanged }: Props) {
  const today = localToday()
  const [view, setView] = useState<'grid' | 'week'>('grid')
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
  const grouped = new Map<string, ConsoleLiveClass[]>()
  for (const item of view === 'week' ? list : []) {
    const day = dateKeyOfInstant(item.startTime)
    grouped.set(day, [...(grouped.get(day) ?? []), item])
  }
  const days = Array.from({ length: 7 }, (_, i) => addLocalDays(start, i))
  const move = (amount: number) => setAnchor(addLocalDays(start, amount * 7))
  const refresh = () => { onChanged?.(); resource.reload() }
  return <section className="min-w-0 rounded-2xl border border-line-card bg-surface-elevated p-4 sm:p-5" aria-label="Lịch học của bạn">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
      <div className="flex flex-wrap items-center gap-2">
        {view === 'grid' ? <div role="group" aria-label="Thời gian" className="flex gap-1">
          {(['upcoming', 'past'] as const).map(value => <Button key={value} size="sm" shape="pill" appearance={tab === value ? 'outline' : 'ghost'} aria-pressed={tab === value} onClick={() => onTabChange(value)}>{value === 'upcoming' ? 'Sắp tới' : 'Đã kết thúc'}</Button>)}
        </div> : <>
        <Button size="sm" shape="pill" appearance="outline" aria-label="Khoảng trước" onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
        <span className="text-sm font-semibold text-text-heading">{formatDdMm(start)} – {formatDdMm(addLocalDays(end, -1))}</span>
        <Button size="sm" shape="pill" appearance="outline" aria-label="Khoảng sau" onClick={() => move(1)}><ChevronRight size={16} /></Button>
        <Button size="sm" shape="pill" appearance="ghost" onClick={() => setAnchor(today)}>Hiện tại</Button>
        </>}
      </div>
      <div className="flex w-full flex-wrap items-center justify-start gap-3 sm:w-auto sm:justify-end">
      <DropdownField ariaLabel="Lọc theo khóa học" value={course || 'all'} isSearchable
        className="w-full sm:w-[280px]" onChange={value => setCourse(value === 'all' ? '' : value ?? '')}
        options={[{ id: 'all', label: 'Tất cả lịch học' }, { id: GENERAL_SCHEDULE, label: 'Luyện tập chung' },
          ...courses.map(([id, label]) => ({ id, label }))]} />
      <div role="group" aria-label="Chế độ hiển thị" className="flex gap-1 rounded-full bg-surface-brand p-1">
        <Button size="sm" shape="pill" appearance={view === 'grid' ? 'fill' : 'ghost'} aria-pressed={view === 'grid'} onClick={() => setView('grid')}>Dạng lưới</Button>
        <Button size="sm" shape="pill" appearance={view === 'week' ? 'fill' : 'ghost'} aria-pressed={view === 'week'} onClick={() => setView('week')}>Dạng lịch</Button>
      </div>
      </div>
    </div>
    {view === 'week' && resource.status === 'loading' ? <div className={styles.weekScroll} role="status" aria-label="Đang tải lịch tuần">
      <div className={styles.weekGrid}>
        {days.map(day => <Skeleton key={day} className={`${styles.dayColumn} h-72 rounded-xl`} />)}
      </div>
    </div>
      : view === 'week' && resource.status !== 'ready' ? <p role="alert" className="py-4 text-sm text-text-secondary">Không tải được lịch học. <button className="underline" onClick={resource.reload}>Thử lại</button></p>
      : view === 'week' ? <div className={styles.weekScroll}>
        <div className={styles.weekGrid}>
          {days.map(day => {
            const items = grouped.get(day) ?? []
            return <section key={day} className={`${styles.dayColumn} min-w-0 rounded-xl border p-2 ${day === today ? 'border-primary/50 bg-surface-brand' : 'border-line bg-surface'}`}>
              <h3 className="mb-2 text-xs font-semibold text-text-heading">{fullDayLabel(day)} · {formatDdMm(day)} {day === today && <span className="text-primary-text">· Hôm nay</span>}</h3>
              {items.length ? <LimitedList limit={3} count={items.length} label={`Lịch ${fullDayLabel(day)}`}>
                {items.map(item => <ClassRow key={item.id} item={item} onChanged={refresh} />)}
              </LimitedList> : <p className="text-xs text-text-secondary">Không có buổi học</p>}
            </section>
          })}
        </div>
      </div> : list.length ? <div className={styles.grid}>
        {list.map(item => <ClassTile key={item.id} item={item} onChanged={refresh} />)}
      </div> : <p className="py-4 text-sm text-text-secondary">Chưa có buổi học</p>}
  </section>
}
