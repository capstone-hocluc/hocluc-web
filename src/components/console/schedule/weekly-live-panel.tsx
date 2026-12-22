import { useMemo, useRef, useState } from 'react'
import Button from '../button'
import ClockSelect from './clock-select'
import { isClock } from './clock-options'
import LiveProgramCalendar from './live-program-calendar'
import DateField from '../date-field'
import Field, { fieldControlClass } from '../form-field'
import Notice from '../notice'
import SelectField from '../select-field'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getCategories } from '../../../services/categoryService'
import { getLiveClassRules } from '../../../services/liveBookingService'
import {
  createLiveProgram,
  getEligibleTeachers,
  isLostLiveProgramAnswer,
  liveProgramErrorMessage,
  previewLiveProgram,
  proposeLiveProgram,
  type LiveProgramPreview,
  type LiveProgramSessionInput,
} from '../../../services/liveProgramService'
import type { DayOfWeek } from '../../../types/scheduling'
import { addLocalDays, localToday } from '../../../lib/scheduling'
import { dayOfWeekFromDateKey, WEEKDAYS_ORDERED } from '../../../lib/liveScheduleFormat'
import { mainSubjects } from '../../../lib/subject-rows'

interface Props {
  /** The page shows the summary and reloads its own week once the sessions exist. */
  onCreated: (summary: string[]) => void
  onOpenAvailability?: () => void
}

interface Row {
  subjectId: string
  dayOfWeek: DayOfWeek
  startTime: string
  endTime: string
  teacherId: string
}

const EMPTY_ROWS: Row[] = [
  { subjectId: '', dayOfWeek: 'MONDAY', startTime: '19:30', endTime: '21:30', teacherId: '' },
  { subjectId: '', dayOfWeek: 'WEDNESDAY', startTime: '19:30', endTime: '21:30', teacherId: '' },
  { subjectId: '', dayOfWeek: 'FRIDAY', startTime: '19:30', endTime: '21:30', teacherId: '' },
]

function durationMinutes(start: string, end: string) {
  const [startHour, startMinute] = start.split(':').map(Number)
  const [endHour, endMinute] = end.split(':').map(Number)
  if ([startHour, startMinute, endHour, endMinute].some((part) => Number.isNaN(part))) return 0
  return endHour * 60 + endMinute - (startHour * 60 + startMinute)
}

interface RowProps {
  index: number
  row: Row
  busy: boolean
  subjects: { id: string; name: string }[]
  onChange: (patch: Partial<Row>) => void
}

/** One weekly row. Its teacher picker only offers teachers the backend says may teach its subject. */
function ProgramRow({ index, row, busy, subjects, onChange }: RowProps) {
  const teachersResource = useScheduleResource(
    row.subjectId ? `live-program-teachers:${row.subjectId}` : null,
    () => getEligibleTeachers(row.subjectId)
  )
  const teachers = teachersResource.data ?? []
  const teacherPlaceholder = !row.subjectId
    ? 'Chọn môn trước'
    : teachersResource.status === 'loading'
      ? 'Đang tải giảng viên…'
      : teachers.length === 0
        ? 'Không có giảng viên dạy được môn này'
        : 'Chọn giảng viên'

  return (
    <div className="grid grid-cols-2 items-center gap-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_100px_14px_100px_minmax(0,1.2fr)]">
      <div className="col-span-2 lg:col-span-1">
        <SelectField
          ariaLabel={`Môn của buổi ${index + 1}`}
          value={row.subjectId}
          placeholder="Chọn môn"
          disabled={busy}
          options={subjects.map((subject) => ({ id: subject.id, label: subject.name }))}
          onChange={(value) => onChange({ subjectId: value })}
        />
      </div>
      <SelectField
        ariaLabel={`Ngày của buổi ${index + 1}`}
        value={row.dayOfWeek}
        disabled={busy}
        options={WEEKDAYS_ORDERED.map((day) => ({ id: day.value, label: day.label }))}
        onChange={(value) => onChange({ dayOfWeek: value as DayOfWeek })}
      />
      <ClockSelect
        ariaLabel={`Bắt đầu buổi ${index + 1}`}
        value={row.startTime}
        disabled={busy}
        onChange={(next) => onChange({ startTime: next })}
      />
      <span aria-hidden="true" className="hidden text-center text-text-tertiary lg:block">
        –
      </span>
      <ClockSelect
        ariaLabel={`Kết thúc buổi ${index + 1}`}
        value={row.endTime}
        disabled={busy}
        onChange={(next) => onChange({ endTime: next })}
      />
      <div className="col-span-2 lg:col-span-1">
        <SelectField
          ariaLabel={`Giảng viên của buổi ${index + 1}`}
          value={row.teacherId}
          placeholder={teacherPlaceholder}
          disabled={busy || teachersResource.status !== 'ready' || teachers.length === 0}
          options={teachers.map((teacher) => ({ id: teacher.teacherId, label: teacher.name }))}
          onChange={(value) => onChange({ teacherId: value })}
        />
      </div>
    </div>
  )
}

/** The subject list is shared by all weekly rows. */
function useSubjects() {
  const resource = useScheduleResource('live-program-subjects', getCategories)
  return useMemo(() => {
    const all = resource.data ?? []
    return mainSubjects(all)
  }, [resource.data])
}

/** Configure a weekly pattern, review its occurrences, then create them. */
export default function WeeklyLivePanel({ onCreated, onOpenAvailability }: Props) {
  const [seriesName, setSeriesName] = useState('')
  const [startDate, setStartDate] = useState(localToday)
  const [endDate, setEndDate] = useState(() => addLocalDays(localToday(), 28))
  const [rows, setRows] = useState<Row[]>(EMPTY_ROWS)
  const [proposalDays, setProposalDays] = useState<DayOfWeek[]>(WEEKDAYS_ORDERED.map((day) => day.value))
  const [problems, setProblems] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [preview, setPreview] = useState<LiveProgramPreview | null>(null)
  const [created, setCreated] = useState<{ createdCount: number; rejectedCount: number; replayed: boolean } | null>(null)
  const [canRetry, setCanRetry] = useState(false)
  const requestIdRef = useRef<string | null>(null)

  const subjects = useSubjects()
  // The duration bounds are the live-class rules the backend already applies (LiveClassProperties,
  // settings-overridable), served by GET /api/v1/live-classes/rules — not a limit invented here.
  const rulesResource = useScheduleResource('live-program-rules', getLiveClassRules)
  const minMinutes = rulesResource.data?.minDurationMinutes
  const maxMinutes = rulesResource.data?.maxDurationMinutes

  const editingDisabled = busy || canRetry
  const invalidatePreview = () => {
    setPreview(null)
    setCreated(null)
    setProblems([])
    setErrorMessage('')
  }

  const changeSessionCount = (count: number) => {
    setRows((current) => {
      const next = current.slice(0, count)
      const usedDays = new Set(next.map((row) => row.dayOfWeek))
      for (const day of WEEKDAYS_ORDERED) {
        if (next.length >= count) break
        if (usedDays.has(day.value)) continue
        next.push({ subjectId: '', teacherId: '', dayOfWeek: day.value, startTime: '19:30', endTime: '21:30' })
      }
      return next
    })
    invalidatePreview()
  }

  const updateRow = (index: number, patch: Partial<Row>) => {
    setRows((current) =>
      current.map((row, i) => {
        if (i !== index) return row
        // Another subject may need another teacher, so the old pick does not survive it.
        if (patch.subjectId !== undefined && patch.subjectId !== row.subjectId) return { ...row, ...patch, teacherId: '' }
        return { ...row, ...patch }
      })
    )
    invalidatePreview()
  }

  const validate = (): string[] => {
    const found: string[] = []
    const name = seriesName.trim()
    if (!name) found.push('Cần tên chuỗi buổi học.')
    else if (name.length > 200) found.push('Tên chuỗi tối đa 200 ký tự.')
    if (!startDate || !endDate) found.push('Cần khoảng ngày lặp lại.')
    else if (startDate > endDate) found.push('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.')
    else if (startDate < localToday()) found.push('Ngày bắt đầu không được ở quá khứ.')
    rows.forEach((row, index) => {
      const label = `Buổi ${index + 1}`
      if (!row.subjectId) found.push(`${label} chưa chọn môn.`)
      if (!row.teacherId) found.push(`${label} chưa chọn giảng viên.`)
      if (!row.startTime || !row.endTime) found.push(`${label} chưa đủ giờ.`)
      else if (![row.startTime, row.endTime].every(isClock)) found.push(`${label} cần giờ hợp lệ theo dạng HH:mm.`)
      else {
        const minutes = durationMinutes(row.startTime, row.endTime)
        if (minutes <= 0) found.push(`${label} cần giờ kết thúc sau giờ bắt đầu.`)
        else if (minMinutes !== undefined && minutes < minMinutes)
          found.push(`${label} ngắn hơn ${minMinutes} phút theo quy định lớp live.`)
        else if (maxMinutes !== undefined && minutes > maxMinutes)
          found.push(`${label} dài hơn ${maxMinutes} phút theo quy định lớp live.`)
      }
    })
    if (rows.length < 1 || rows.length > 7) found.push('Chọn từ 1 đến 7 buổi mỗi tuần.')
    if (new Set(rows.map((row) => row.dayOfWeek)).size !== rows.length)
      found.push('Mỗi buổi cần một ngày khác nhau trong tuần.')
    return found
  }

  const inputs = (): LiveProgramSessionInput[] =>
    rows.map((row) => ({
      dayOfWeek: row.dayOfWeek,
      startTime: row.startTime,
      endTime: row.endTime,
      subjectId: row.subjectId,
      teacherId: row.teacherId,
    }))

  const runPreview = async () => {
    const found = validate()
    setProblems(found)
    if (found.length) return
    setBusy(true)
    setErrorMessage('')
    setCreated(null)
    setCanRetry(false)
    try {
      setPreview(await previewLiveProgram({ seriesName: seriesName.trim(), startDate, endDate, sessions: inputs() }))
    } catch (error) {
      setErrorMessage(liveProgramErrorMessage(error))
      setPreview(null)
    } finally {
      setBusy(false)
    }
  }

  const runProposal = async () => {
    const found = validate().filter((message) => !message.includes('chưa chọn giảng viên.')
      && !message.includes('một ngày khác nhau'))
    if (proposalDays.length < rows.length) found.push('Chọn ít nhất một ngày khả dụng cho mỗi buổi trong tuần.')
    setProblems(found)
    if (found.length) return
    setBusy(true)
    invalidatePreview()
    try {
      // Suggest a weekly pattern, then revalidate that exact pattern across the full range before creation.
      // Each row keeps its own time; only the day and the teacher are proposed.
      const answer = await proposeLiveProgram({
        seriesName: seriesName.trim(), startDate, endDate,
        subjectIds: rows.map((row) => row.subjectId),
        slots: proposalDays.map((dayOfWeek) => ({ dayOfWeek, startTime: rows[0].startTime, endTime: rows[0].endTime })),
        sessions: rows.map((row) => ({ subjectId: row.subjectId, startTime: row.startTime, endTime: row.endTime })),
      })
      const weeks = [...new Set(answer.sessions.map((session) => session.weekStart))].sort()
      const week = weeks.find((key) => answer.sessions.filter((session) => session.weekStart === key).length === rows.length)
        ?? weeks[0]
      const candidates = answer.sessions.filter((session) => session.weekStart === week)
      const used = new Set<number>()
      const next = rows.map((row) => {
        const index = candidates.findIndex((session, i) => !used.has(i) && session.subjectId === row.subjectId
          && session.start.slice(0, 5) === row.startTime && session.end.slice(0, 5) === row.endTime)
        if (index < 0) return { ...row, teacherId: '' }
        used.add(index)
        const session = candidates[index]
        return { subjectId: row.subjectId, teacherId: session.teacherId,
          dayOfWeek: dayOfWeekFromDateKey(session.date),
          startTime: session.start.slice(0, 5), endTime: session.end.slice(0, 5) }
      })
      setRows(next)
      if (next.some((row) => !row.teacherId)) {
        setErrorMessage(['Chưa đề xuất đủ buổi. Hãy điều chỉnh ngày, giờ hoặc chọn giảng viên cho các buổi còn thiếu.',
          ...new Set((answer.unplaced ?? []).map((item) => item.reason))].join(' · '))
      } else {
        setPreview(await previewLiveProgram({ seriesName: seriesName.trim(), startDate, endDate, sessions: next }))
      }
    } catch (error) {
      setErrorMessage(liveProgramErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const runCreate = async (requestId: string, sessions: LiveProgramSessionInput[]) => {
    setBusy(true)
    setErrorMessage('')
    setCanRetry(false)
    try {
      const result = await createLiveProgram({
        requestId,
        seriesName: seriesName.trim(),
        startDate,
        endDate,
        sessions,
      })
      requestIdRef.current = null
      setPreview(result)
      setCreated({
        createdCount: result.createdCount,
        rejectedCount: result.rejectedCount,
        replayed: result.replayed,
      })
      const summary = [`Đã tạo ${result.createdCount} buổi live của chuỗi “${seriesName.trim()}”.`]
      if (result.rejectedCount > 0) summary.push(`${result.rejectedCount} buổi bị từ chối; xem lý do ở bản xem trước.`)
      if (result.replayed)
        summary.push('Yêu cầu này đã được xử lý trước đó, nên kết quả cũ được trả lại và không tạo trùng buổi.')
      onCreated([...summary, ...(result.warnings ?? [])])
    } catch (error) {
      if (isLostLiveProgramAnswer(error)) {
        // The batch may or may not exist: the same requestId asks for the first answer instead of creating twice.
        setCanRetry(true)
        setErrorMessage(
          'Không nhận được kết quả tạo buổi. Hãy thử lại đúng yêu cầu này để hệ thống trả về kết quả cũ, không tạo trùng.'
        )
      } else {
        setErrorMessage(liveProgramErrorMessage(error))
        requestIdRef.current = null
      }
    } finally {
      setBusy(false)
    }
  }

  const submitCreate = () => {
    if (!preview?.canCreate) {
      setErrorMessage('Hãy xem trước và sửa hết các buổi chưa hợp lệ.')
      return
    }
    // One new requestId per click on create; only a retry of this same batch reuses it.
    const requestId = crypto.randomUUID()
    requestIdRef.current = requestId
    void runCreate(requestId, inputs())
  }

  const retryCreate = () => {
    const requestId = requestIdRef.current
    if (!requestId) return
    void runCreate(requestId, inputs())
  }

  const sessions = preview?.sessions ?? []
  const blocking = sessions.filter((session) => session.errors.length > 0).length
  const missing = (preview?.coverage ?? []).reduce((sum, week) => sum + week.missing, 0)
  const durationHint =
    minMinutes !== undefined && maxMinutes !== undefined
      ? `Mỗi buổi dài từ ${minMinutes} đến ${maxMinutes} phút theo quy định lớp live hiện hành.`
      : 'Thời lượng mỗi buổi theo quy định lớp live hiện hành.'

  return (
    <section
      aria-label="Lịch live hàng tuần"
      className="flex flex-col gap-4 rounded-xl border border-card-border bg-card-background p-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 shrink-0 text-base font-semibold text-text-primary">Lịch live hàng tuần</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Button appearance="outline" disabled={editingDisabled} onClick={() => void runProposal()}>Đề xuất lịch</Button>
        <Button appearance="outline" disabled={editingDisabled} onClick={() => void runPreview()}>
          {busy && !preview ? 'Đang kiểm tra…' : 'Xem trước'}
        </Button>
        {canRetry ? (
          <Button disabled={busy} onClick={retryCreate}>
            {busy ? 'Đang thử lại…' : 'Thử lại cùng yêu cầu'}
          </Button>
        ) : (
          <Button disabled={busy || !preview?.canCreate || blocking > 0} onClick={submitCreate}>
            {busy && preview ? 'Đang tạo…' : `Tạo ${sessions.length} buổi`}
          </Button>
        )}

      </div>
      </header>
        {sessions.length > 0 && (
          <span className="text-xs text-text-tertiary">
            {sessions.length} buổi dự kiến · {blocking} buổi chưa hợp lệ
            {missing > 0 ? ` · thiếu ${missing} buổi trong khoảng lặp` : ''}
          </span>
        )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Field label="Tên chuỗi buổi học" required>
          <input
            value={seriesName}
            maxLength={200}
            disabled={editingDisabled}
            aria-label="Tên chuỗi buổi học"
            placeholder="Ví dụ: Live Toán 12 tuần 3 buổi"
            onChange={(event) => {
              setSeriesName(event.target.value)
              invalidatePreview()
            }}
            className={fieldControlClass}
          />
        </Field>
        <DateField
          label="Lặp từ ngày"
          value={startDate}
          min={localToday()}
          max={endDate}
          disabled={editingDisabled}
          onChange={(value) => { setStartDate(value); invalidatePreview() }}
          required
        />
        <DateField label="Đến ngày" value={endDate} min={startDate} disabled={editingDisabled}
          onChange={(value) => { setEndDate(value); invalidatePreview() }} required />
      </div>

      <div className="flex flex-col gap-2.5">
        <Field label="Số buổi mỗi tuần">
          <SelectField
            ariaLabel="Số buổi mỗi tuần"
            value={String(rows.length)}
            disabled={editingDisabled}
            onChange={(value) => changeSessionCount(Number(value))}
            options={Array.from({ length: 7 }, (_, index) => ({ id: String(index + 1), label: `${index + 1} buổi / tuần` }))}
          />
        </Field>
        {rows.map((row, index) => (
          <ProgramRow
            key={index}
            index={index}
            row={row}
            busy={editingDisabled}
            subjects={subjects}
            onChange={(patch) => updateRow(index, patch)}
          />
        ))}
        <p className="m-0 text-xs text-text-tertiary">
          {durationHint} Học viên đã mua bất kỳ khóa trả phí nào trả giá member. Chưa mua trả gấp đôi. Khóa miễn phí
          không tính.
          {preview ? ` Giá chuỗi này: ${preview.memberPrice} / ${preview.outsiderPrice} Star mỗi buổi.` : ''}
        </p>
      </div>

      {problems.length > 0 && (
        <Notice tone="danger">
          <div className="space-y-1">
            {problems.map((problem) => (
              <p key={problem} className="m-0 text-sm">
                {problem}
              </p>
            ))}
          </div>
        </Notice>
      )}
      {errorMessage && <Notice tone="danger">{errorMessage}</Notice>}
      {errorMessage.startsWith('Chưa đề xuất đủ buổi.') && onOpenAvailability && <div><Button appearance="outline" onClick={onOpenAvailability}>Xem lịch rảnh giảng viên</Button></div>}
      {preview && preview.warnings.length > 0 && (
        <Notice tone="warning">
          <div className="space-y-1">
            {preview.warnings.map((warning) => (
              <p key={warning} className="m-0 text-sm">
                {warning}
              </p>
            ))}
          </div>
        </Notice>
      )}
      {created && (
        <Notice tone={created.rejectedCount > 0 ? 'warning' : 'info'}>
          Đã tạo {created.createdCount} buổi; {created.rejectedCount} buổi bị từ chối.
          {created.replayed ? ' Yêu cầu này đã được xử lý trước đó nên không có buổi nào bị tạo trùng.' : ''}
        </Notice>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-text-secondary">Ngày cho phép đề xuất:</span>
        {WEEKDAYS_ORDERED.map((day) => (
          <Button key={day.value} size="sm" appearance={proposalDays.includes(day.value) ? 'fill' : 'outline'}
            aria-pressed={proposalDays.includes(day.value)} disabled={editingDisabled}
            onClick={() => setProposalDays((current) => current.includes(day.value)
              ? current.filter((value) => value !== day.value) : [...current, day.value])}>
            {day.short}
          </Button>
        ))}
      </div>
      <p className="m-0 text-xs text-text-tertiary">Khi bấm “Đề xuất lịch”, hệ thống chỉ chọn trong các ngày được bật, giữ nguyên giờ bạn đặt cho từng buổi và mỗi ngày một buổi. Bạn có thể chỉnh kết quả trước khi tạo.</p>


      {sessions.length > 0 && <LiveProgramCalendar sessions={sessions} />}
    </section>
  )
}
