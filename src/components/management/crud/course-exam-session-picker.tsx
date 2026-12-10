import { useCallback, useState } from 'react'
import {
  Select,
  SelectContent,
  SelectHeader,
  SelectIndicator,
  SelectItem,
  SelectSection,
  SelectTrigger,
} from '../../tailgrids/core/select'
import { cn } from '../../../lib/cn'
import type { ExamSession, ExamSessionSummary, ExamYear } from '../../../services/examYearService'
import { examDateRange, formatExamDate } from './exam-year-labels'

interface Props {
  years: ExamYear[] | null
  loading: boolean
  value: string[]
  onChange: (value: string[]) => void
  /** The exam round the course's roadmap track prepares for; null takes any round. */
  roundNo: number | null
  /** The sittings the course is saved with, kept choosable even when they no longer qualify. */
  current: ExamSessionSummary[]
  /** The exam date typed on a course saved before sittings existed; kept while no sitting is picked. */
  legacyDate: string | null
  disabled?: boolean
  invalid?: boolean
}

const todayText = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/**
 * The sittings a course can still prepare for, by year: years not closed and not past, sittings
 * whose last exam day has not gone by and that fit the track's round. Saved ones always stay.
 */
function openSessionGroups(years: ExamYear[], roundNo: number | null, keep: string[]) {
  const today = todayText()
  const thisYear = new Date().getFullYear()
  const fitsTrack = (session: ExamSession) => roundNo == null || session.roundNo === roundNo
  return [...years]
    .sort((a, b) => a.examYear - b.examYear)
    .map((year) => ({
      year,
      sessions: year.sessions.filter(
        (session) =>
          keep.includes(session.id) ||
          (year.status !== 'CLOSED' &&
            year.examYear >= thisYear &&
            (session.examEndDate ?? session.examStartDate) >= today &&
            fitsTrack(session))
      ),
    }))
    .filter((group) => group.sessions.length > 0)
}

const sessionText = (
  session: Pick<ExamSession, 'name' | 'examStartDate' | 'examEndDate' | 'dateConfirmed'>
) => `${session.name} · ${examDateRange(session)}${session.dateConfirmed ? '' : ' · Dự kiến'}`

/** The exam sittings of a roadmap course, several at once, picked from a dropdown grouped by exam year. */
export default function CourseExamSessionPicker({
  years,
  loading,
  value,
  onChange,
  roundNo,
  current,
  legacyDate,
  disabled,
  invalid,
}: Props) {
  const [portalContainer, setPortalContainer] = useState<Element>()
  const captureTrigger = useCallback((trigger: HTMLButtonElement | null) => {
    if (trigger) setPortalContainer(trigger.closest('dialog, [data-select-portal]') ?? undefined)
  }, [])

  const groups = openSessionGroups(years ?? [], roundNo, value)
  const listed = new Set(groups.flatMap((group) => group.sessions.map((session) => session.id)))
  // Saved sittings while the years load, or when their year has left the list.
  const orphans = current.filter((session) => value.includes(session.id) && !listed.has(session.id))
  const byId = new Map<
    string,
    Pick<ExamSession, 'name' | 'examStartDate' | 'examEndDate' | 'dateConfirmed'>
  >(
    [...orphans, ...groups.flatMap((group) => group.sessions)].map((session) => [
      session.id,
      session,
    ])
  )
  const picked = value
    .map((id) => byId.get(id))
    .filter((session) => !!session)
    .sort((a, b) => a.examStartDate.localeCompare(b.examStartDate))
  const nothing = !loading && groups.length === 0 && orphans.length === 0

  // One sitting shows its date; several show their names only, so the button stays one line.
  const summary = picked.length
    ? picked.length === 1
      ? `${picked[0].name} · ${formatExamDate(picked[0].examStartDate)}`
      : picked.map((session) => session.name).join(', ')
    : loading
      ? 'Đang tải các đợt thi…'
      : legacyDate
        ? `Giữ ngày thi cũ ${formatExamDate(legacyDate)}`
        : 'Chọn đợt thi'

  return (
    <div className="flex flex-col gap-1.5">
      <Select
        aria-label="Đợt thi"
        selectionMode="multiple"
        value={value}
        onChange={(keys: unknown[]) => onChange(keys.map(String))}
        isInvalid={invalid}
        className="w-full min-w-0"
      >
        <SelectTrigger
          ref={captureTrigger}
          size="sm"
          isDisabled={disabled || loading || nothing}
          className="h-10 w-full min-w-0 text-left font-normal shadow-none"
        >
          <span className={cn('truncate', !picked.length && 'text-input-placeholder-text')}>
            {summary}
          </span>
          <SelectIndicator />
        </SelectTrigger>
        <SelectContent
          data-hocluc-select-menu=""
          UNSTABLE_portalContainer={portalContainer}
          className="z-[100] max-h-72 min-w-72 border border-card-border shadow-lg"
        >
          {groups.map(({ year, sessions }) => (
            <SelectSection key={year.id}>
              <SelectHeader className="px-2 py-1.5 text-xs font-semibold text-text-tertiary uppercase">
                {year.name}
              </SelectHeader>
              {sessions.map((session) => (
                <SelectItem
                  key={session.id}
                  id={session.id}
                  textValue={sessionText(session)}
                  className="min-h-9 py-2 pr-8 pl-2"
                >
                  {sessionText(session)}
                </SelectItem>
              ))}
            </SelectSection>
          ))}
          {orphans.map((session) => (
            <SelectItem
              key={session.id}
              id={session.id}
              textValue={sessionText(session)}
              className="min-h-9 py-2 pr-8 pl-2"
            >
              {`${session.examYearName} · ${sessionText(session)}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {nothing && (
        <p className="text-xs text-text-tertiary">
          Chưa có đợt thi nào sắp tới{roundNo != null ? ` cho đợt ${roundNo}` : ''}. Thêm ở tab “Đợt
          thi” của trang Khóa học.
        </p>
      )}
    </div>
  )
}
