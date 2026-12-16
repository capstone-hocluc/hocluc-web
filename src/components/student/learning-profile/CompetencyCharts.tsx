import { useId, useState } from 'react'
import Progress from '../../ui/Progress'
import DropdownField from '../../ui/DropdownField'
import type { CourseCompetency } from '../../../services/freeExamService'
import { formatDateTime } from '../../../lib/courseFormat'

const ranges = [
  { id: '1', label: '1 tháng gần nhất' },
  { id: '3', label: '3 tháng gần nhất' },
  { id: '6', label: '6 tháng gần nhất' },
  { id: 'all', label: 'Tất cả thời gian' },
]

function rangeStart(months: number) {
  const date = new Date()
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() - months)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDay))
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function shortDate(timestamp: number, span: number) {
  return new Intl.DateTimeFormat('vi-VN', span > 0 && span < 86400000
    ? { hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', ...(span > 31536000000 ? { year: '2-digit' } : {}) }).format(timestamp)
}

export default function CompetencyCharts({ data }: { data: CourseCompetency }) {
  const id = useId().replace(/:/g, '')
  const [range, setRange] = useState('1')
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const start = range === 'all' ? -Infinity : rangeStart(Number(range))
  const exams = data.exams
    .map(exam => ({ ...exam, timestamp: exam.submittedAt ? Date.parse(exam.submittedAt) : NaN }))
    .filter(exam => Number.isFinite(exam.timestamp) && exam.timestamp >= start && exam.timestamp <= Date.now())
    .sort((a, b) => a.timestamp - b.timestamp)
  const firstTime = exams[0]?.timestamp ?? 0
  const timeSpan = (exams[exams.length - 1]?.timestamp ?? 0) - firstTime
  const points = exams.map(exam => ({
    ...exam,
    x: timeSpan === 0 ? 257 : 36 + (exam.timestamp - firstTime) * 442 / timeSpan,
    y: 142 - Math.max(0, Math.min(100, exam.percentage)) * 1.2,
  }))
  const tickCount = timeSpan ? Math.min(5, Math.max(2, Math.ceil(timeSpan / 86400000) + 1)) : points.length ? 1 : 0
  const ticks = Array.from({ length: tickCount }, (_, index) => ({
    x: tickCount === 1 ? 257 : 36 + index * 442 / (tickCount - 1),
    timestamp: tickCount === 1 ? firstTime : firstTime + index * timeSpan / (tickCount - 1),
  }))
  const active = activeIndex == null ? undefined : points[activeIndex]
  const line = points.map(point => `${point.x},${point.y}`).join(' ')
  const categories = [...data.categories].sort((a, b) => b.percentage - a.percentage)

  return <div className="grid min-w-0 gap-3 min-[1050px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    <section className="min-w-0 rounded-2xl border border-line-card p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Tiến trình đánh giá</h3>
        <DropdownField ariaLabel="Khoảng thời gian đánh giá" value={range} options={ranges}
          onChange={value => { if (value) { setRange(value); setActiveIndex(null) } }}
          triggerClassName="w-44 shrink-0 rounded-full" />
      </div>
      {points.length ? <div className="relative">
        <svg viewBox="0 0 500 172" className="block w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          role="group" tabIndex={0} aria-label="Biểu đồ điểm theo thời gian. Dùng phím mũi tên để xem từng bài."
          onPointerMove={event => {
            const rect = event.currentTarget.getBoundingClientRect()
            const x = (event.clientX - rect.left) / rect.width * 500
            const y = (event.clientY - rect.top) / rect.height * 172
            let nearest = 0
            let distance = Infinity
            points.forEach((point, index) => {
              const d = Math.hypot(point.x - x, point.y - y)
              if (d < distance) { distance = d; nearest = index }
            })
            setActiveIndex(nearest)
          }}
          onPointerLeave={() => setActiveIndex(null)}
          onFocus={() => setActiveIndex(0)} onBlur={() => setActiveIndex(null)}
          onKeyDown={event => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault()
              setActiveIndex(current => Math.max(0, Math.min(points.length - 1, (current ?? 0) + (event.key === 'ArrowRight' ? 1 : -1))))
            }
          }}>
          <defs><linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity=".18" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity=".01" />
          </linearGradient></defs>
          {[0, 25, 50, 75, 100].map(value => <g key={value}>
            <line x1="36" x2="478" y1={142 - value * 1.2} y2={142 - value * 1.2} stroke="var(--color-line-soft)" strokeDasharray="4 4" />
            <text x="30" y={146 - value * 1.2} textAnchor="end" fill="var(--color-text-secondary)" fontSize="10">{value}%</text>
          </g>)}
          {points.length > 1 && <>
            <polygon points={`${points[0].x},142 ${line} ${points[points.length - 1].x},142`} fill={`url(#${id}-fill)`} />
            <polyline points={line} fill="none" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinejoin="round" />
          </>}
          {ticks.map((tick, index) => <g key={index}>
            <line x1={tick.x} x2={tick.x} y1="142" y2="147" stroke="var(--color-line)" />
            <text x={tick.x} y="161" textAnchor="middle" fill="var(--color-text-secondary)" fontSize="10">{shortDate(tick.timestamp, timeSpan)}</text>
          </g>)}
          {active && <g pointerEvents="none">
            <line x1={active.x} x2={active.x} y1="22" y2="142" stroke="var(--color-primary)" strokeDasharray="4 3" opacity=".65" />
            <line x1="36" x2="478" y1={active.y} y2={active.y} stroke="var(--color-primary)" strokeDasharray="4 3" opacity=".4" />
          </g>}
          {points.map((point, index) => <circle key={point.attemptId} cx={point.x} cy={point.y}
            r={index === activeIndex ? 6.5 : 4.5} fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="2" />)}
        </svg>
        {active && <div role="status" className="pointer-events-none absolute top-0 z-10 w-max max-w-[75%] -translate-x-1/2 rounded-xl border border-line-card bg-surface px-3 py-2 text-xs shadow-card"
          style={{ left: `${Math.max(22, Math.min(78, active.x / 5))}%` }}>
          <strong className="block text-text-heading">{active.quizTitle}</strong>
          <span className="text-text-secondary">{formatDateTime(active.submittedAt!)}</span>
          <div className="mt-1 font-semibold text-primary-text">{active.percentage}% · {active.score}/{active.maxScore} điểm</div>
        </div>}
      </div> : <p className="py-6 text-sm text-text-secondary">Chưa có kết quả có ngày nộp trong khoảng thời gian này.</p>}
      {range === 'all' && exams.length < data.exams.length && <p className="mt-2 text-xs text-text-secondary">Có {data.exams.length - exams.length} kết quả thiếu ngày nộp hợp lệ, chưa thể vẽ trên trục thời gian.</p>}
    </section>
    <section className="min-w-0 rounded-2xl border border-line-card p-4">
      <h3 className="mb-3 font-semibold">Năng lực theo lĩnh vực</h3>
      {categories.length ? <>
        <ul aria-label="Các lĩnh vực năng lực" tabIndex={categories.length > 3 ? 0 : undefined}
          className="max-h-64 space-y-3 overflow-y-auto overscroll-y-contain pr-2 focus-visible:outline-2 focus-visible:outline-focus-ring">
          {categories.map((category, index) => <li key={category.categoryId}>
          <div className="mb-1 flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate" title={category.categoryName}>{category.categoryName}</span>
            <strong className={index === 0 ? 'text-success' : 'text-primary-text'}>{category.percentage}%</strong>
          </div>
          <Progress value={category.percentage} aria-label={`Tỷ lệ đúng ${category.categoryName}`} />
        </li>)}</ul>
      </> : <p className="text-sm text-text-secondary">Chưa có kết quả theo lĩnh vực.</p>}
    </section>
  </div>
}
