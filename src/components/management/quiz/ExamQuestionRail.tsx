import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import { Plus } from '../../console/icons'
import { useDragReorder } from '../crud/use-drag-reorder'
import { Checkbox } from '../../tailgrids/core/checkbox'
import { GuidedList, TreeRow } from '../exam-doc/doc-tree'
import { questionStatus, type DraftSection } from './exam-draft'
import ExamRailRow from './exam-rail-row'
import QuestionAreaCell from './QuestionAreaCell'
import type { QuestionAreas } from './use-question-areas'
import { revealRow, STATUS_DOT } from './exam-rail-status'

const LEGEND: Array<{ label: string; tone: string }> = [
  { label: 'Thiếu đáp án', tone: STATUS_DOT['missing-answer'] },
  { label: 'Cần rà soát', tone: STATUS_DOT['needs-review'] },
]

/** A part's row with its questions under it; a question newly selected in it unfolds it. */
function QuestionGroup({ title, count, selectedId, children }: { title: string; count: number; selectedId: string | null; children: ReactNode }) {
  const [state, setState] = useState({ selectedId, expanded: true })
  if (state.selectedId !== selectedId) {
    setState({ selectedId, expanded: selectedId !== null || state.expanded })
  }
  const toggle = () => setState({ selectedId, expanded: !state.expanded })
  return (
    <li>
      <TreeRow depth={2} label={title} icon={null} minor expanded={state.expanded} onToggle={toggle} onClick={toggle}
        trailing={<span aria-hidden className="shrink-0 pr-2 text-xs text-text-tertiary tabular-nums">{count}</span>} />
      {state.expanded && children}
    </li>
  )
}

/**
 * An exam's questions under its row in the list of exams, laid out as the AI workspace's outline: the parts as foldable
 * rows, each question on a line with its number, the start of the stem, and a dot for what it still needs.
 */
export default function ExamQuestionRail({
  sections, selectedId, label = 'Danh sách câu hỏi', canEditStructure, busy, selectDisabled = false, areas,
  onSelect, onAddQuestion, onAddSection, onReorderQuestion, onShiftQuestion,
}: {
  sections: DraftSection[]
  selectedId: string | null
  label?: string
  /** Sections and questions may be added; false for a fixed structure, a locked exam or one that is not open. */
  canEditStructure: boolean
  busy: boolean
  /** A question cannot be gone to now. */
  selectDisabled?: boolean
  /** Each question's area, for a placement exam: shown beside the question and changed from a menu. */
  areas?: QuestionAreas
  onSelect: (clientId: string) => void
  onAddQuestion?: (sectionId: string) => void
  onAddSection?: () => void
  onReorderQuestion?: (fromId: string, toId: string) => void
  onShiftQuestion?: (id: string, direction: -1 | 1) => void
}) {
  const [onlyUnresolved, setOnlyUnresolved] = useState(false)
  const railRef = useRef<HTMLElement>(null)
  const drag = useDragReorder((from, to) => onReorderQuestion?.(from, to), (id, direction) => onShiftQuestion?.(id, direction))
  const canDrag = canEditStructure && !busy && Boolean(onReorderQuestion)

  useEffect(() => {
    revealRow(railRef.current?.querySelector('[aria-current="true"]'))
  }, [selectedId, onlyUnresolved])

  // Numbers run across the whole exam, in the order the questions are saved.
  let counter = 0
  const rows = sections.map((section) => ({
    section,
    cells: section.questions.map((question) => ({ question, number: ++counter, status: questionStatus(question) })),
  }))
  const unresolved = rows.reduce((total, row) => total + row.cells.filter((cell) => cell.status !== 'ok').length, 0)

  return (
    <nav ref={railRef} aria-label={label} className="flex flex-col">
      {areas?.error && <p role="alert" className="m-0 py-1 pr-2 pl-12 text-xs text-badge-error-text">{areas.error}</p>}
      {(unresolved > 0 || onlyUnresolved) && (
        <div className="flex flex-col gap-1.5 py-1.5 pr-2 pl-12">
          <Checkbox isSelected={onlyUnresolved} onChange={setOnlyUnresolved} className="text-xs text-text-secondary">
            Chỉ câu cần xử lý ({unresolved})
          </Checkbox>
          <ul aria-label="Chú thích màu" className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs text-text-tertiary">
            {LEGEND.map((item) => (
              <li key={item.label} className="flex items-center gap-1.5">
                <span aria-hidden className={cn('size-2 rounded-full', item.tone)} />
                {item.label}
              </li>
            ))}
          </ul>
        </div>
      )}

      <GuidedList depth={2}>
        {rows.map(({ section, cells }, index) => {
          const shown = onlyUnresolved ? cells.filter((cell) => cell.status !== 'ok') : cells
          if ((onlyUnresolved || !canEditStructure) && shown.length === 0) return null
          const startsGroup = section.parentTitle !== null && section.parentTitle !== sections[index - 1]?.parentTitle
          return [
            startsGroup && (
              <li key={`${section.clientId}-parent`} className="truncate pt-2 pr-2 pb-1 pl-10 text-xs font-semibold text-text-tertiary" title={section.parentTitle ?? undefined}>
                {section.parentTitle}
              </li>
            ),
            <QuestionGroup key={section.clientId} title={section.childTitle ?? section.title} count={cells.length}
              selectedId={cells.some(cell => cell.question.clientId === selectedId) ? selectedId : null}>
              <GuidedList depth={3}>
                {shown.map(({ question, number, status }) => {
                  const sortable = canDrag ? drag.rowProps(question.clientId) : undefined
                  const handle = canDrag ? drag.handleProps(question.clientId, `câu ${number}`, busy) : undefined
                  return (
                    <li key={question.clientId} className="ml-12 flex min-w-0 flex-col">
                      <ExamRailRow
                        {...sortable}
                        number={number}
                        text={question.questionText}
                        status={status}
                        selected={question.clientId === selectedId}
                        disabled={selectDisabled}
                        onClick={() => onSelect(question.clientId)}
                        onPointerDown={handle?.onPointerDown}
                        onPointerUp={handle?.onPointerUp}
                        onKeyDown={handle?.onKeyDown}
                        aria-keyshortcuts={canDrag ? 'ArrowUp ArrowDown' : undefined}
                        className={sortable?.className}
                      />
                      {/* The menu sits on its own line under the row's button, not in it: a button holds no other
                          control, and the panel is too narrow for the stem and a long area name side by side. */}
                      {areas && !(areas.ready && !question.serverId) && (
                        <div className="flex min-w-0 pb-1 pl-7">
                          <QuestionAreaCell areas={areas} number={number} serverId={question.serverId} />
                        </div>
                      )}
                    </li>
                  )
                })}
                {canEditStructure && !onlyUnresolved && onAddQuestion && (
                  <li className="ml-12 pl-4">
                    <Button appearance="ghost" size="sm" disabled={busy} onClick={() => onAddQuestion(section.clientId)}>
                      <Plus size={14} />Thêm câu hỏi
                    </Button>
                  </li>
                )}
              </GuidedList>
            </QuestionGroup>,
          ]
        })}
        {canEditStructure && !onlyUnresolved && onAddSection && (
          <li className="ml-8 pt-1 pr-1 pb-2 pl-4">
            <Button appearance="outline" size="sm" className="w-full" disabled={busy} onClick={onAddSection}>
              <Plus size={14} />Thêm phần thi
            </Button>
          </li>
        )}
      </GuidedList>
    </nav>
  )
}
