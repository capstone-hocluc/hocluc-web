import { useState } from 'react'
import Button from '../button'
import Notice from '../notice'
import Status from '../status'
import { ChevronLeft, ChevronRight } from '../icons'
import LiveWeekGrid from './live-week-grid'
import type { LiveProgramSession } from '../../../services/liveProgramService'
import type { ConsoleLiveClass } from '../../../services/liveClassService'
import { startOfLocalWeek } from '../../../lib/scheduling'
import { formatDdMmYyyy, formatWeekRangeLabel } from '../../../lib/liveScheduleFormat'

const sessionId = (session: LiveProgramSession) => `preview-${session.index}-${session.date}`

export default function LiveProgramCalendar({ sessions }: { sessions: LiveProgramSession[] }) {
  const [weekIndex, setWeekIndex] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const weeks = [...new Set(sessions.map((session) => startOfLocalWeek(session.date)))].sort()
  const index = Math.min(weekIndex, weeks.length - 1)
  const weekStart = weeks[index]
  const weekSessions = sessions.filter((session) => startOfLocalWeek(session.date) === weekStart)
  const selected = weekSessions.find((session) => sessionId(session) === selectedId) ?? weekSessions[0]
  const classes: ConsoleLiveClass[] = weekSessions.map((session) => ({
    id: sessionId(session), title: session.title, subjectName: session.subjectName,
    teacherName: session.teacherName, startTime: session.startTime, endTime: session.endTime,
    status: 'SCHEDULED', needsAttention: session.errors.length > 0 || Boolean(session.attention),
  }))
  if (!weekStart) return null

  return (
    <section aria-label="Xem trước lịch live" className="overflow-hidden rounded-xl border border-card-border">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-card-border px-3 py-2">
        <h3 className="text-sm font-semibold text-text-primary">Xem trước lịch live</h3>
        <div className="flex items-center gap-2">
          <Button size="icon" appearance="outline" aria-label="Tuần trước của bản xem trước" disabled={index === 0} onClick={() => setWeekIndex(index - 1)}><ChevronLeft size={16} /></Button>
          <span className="text-sm text-text-primary">{formatWeekRangeLabel(weekStart)}</span>
          <Button size="icon" appearance="outline" aria-label="Tuần sau của bản xem trước" disabled={index === weeks.length - 1} onClick={() => setWeekIndex(index + 1)}><ChevronRight size={16} /></Button>
          <span className="text-xs text-text-tertiary">{index + 1}/{weeks.length} tuần</span>
        </div>
      </header>
      <LiveWeekGrid bare mode="management" weekStart={weekStart} classes={classes}
        selectedId={selected ? sessionId(selected) : null} onSelect={(item) => setSelectedId(item.id)} showLegend={false}
        secondaryText={(item) => item.teacherName ?? ''} />
      {selected && (
        <div className="flex flex-wrap items-center gap-2 border-t border-card-border px-3 py-2 text-sm text-text-secondary">
          <span>{formatDdMmYyyy(selected.date)} · {selected.start.slice(0, 5)}–{selected.end.slice(0, 5)} · {selected.subjectName} · {selected.teacherName}</span>
          <Status tone={selected.errors.length ? 'danger' : selected.attention ? 'warning' : 'success'}>
            {selected.liveClassId ? 'Đã tạo' : selected.errors.length ? 'Chưa hợp lệ' : selected.attention ? 'Cần lưu ý' : 'Hợp lệ'}
          </Status>
          {selected.attention && <span>{selected.attention}</span>}
        </div>
      )}
      {sessions.some((session) => session.errors.length > 0) && (
        <div className="px-3 pb-3">
          <Notice tone="danger"><ul className="space-y-1">
            {sessions.filter((session) => session.errors.length > 0).map((session) => <li key={sessionId(session)}>
              {formatDdMmYyyy(session.date)} · {session.subjectName}: {session.errors.join(' · ')}
            </li>)}
          </ul></Notice>
        </div>
      )}
    </section>
  )
}
