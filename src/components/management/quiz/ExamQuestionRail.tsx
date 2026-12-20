import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button as AriaButton, Disclosure, DisclosurePanel, Heading } from 'react-aria-components'
import { cn } from '../../../lib/cn'
import Button from '../../console/button'
import { ArrowLeft, ChevronDown, Plus } from '../../console/icons'
import { useDragReorder } from '../crud/use-drag-reorder'
import ScrollArea from '../../ui/ScrollArea'
import { Checkbox } from '../../tailgrids/core/checkbox'
import { questionStatus, type DraftSection } from './exam-draft'
import ExamRailRow from './exam-rail-row'
import QuestionAreaCell from './QuestionAreaCell'
import type { QuestionAreas } from './use-question-areas'
import { STATUS_DOT } from './exam-rail-status'


const LEGEND: Array<{ label: string; tone: string }> = [
  { label: 'Thiếu đáp án', tone: STATUS_DOT['missing-answer'] },
  { label: 'Cần rà soát', tone: STATUS_DOT['needs-review'] },
]

const ICON_BUTTON = 'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-icon-tertiary transition-colors hover:bg-background-gray-secondary hover:text-text-primary focus-visible:ring-2 focus-visible:ring-input-primary-focus-border focus-visible:outline-none'

/** Reveal a newly active question without remounting the group's focused controls. */
function QuestionGroup({ selectedId, children }: { selectedId: string | null; children: ReactNode }) {
  const [state, setState] = useState({ selectedId, expanded: true })
  if (state.selectedId !== selectedId) {
    setState({ selectedId, expanded: selectedId !== null || state.expanded })
  }
  return <Disclosure isExpanded={state.expanded} onExpandedChange={(expanded) => setState({ selectedId, expanded })} className="rounded-lg">{children}</Disclosure>
}

/**
 * The exam's sections as foldable groups, each listing its questions one to a line as the AI workspace's outline
 * does: the number, the start of the stem, and a dot for what the question still needs.
 */
export default function ExamQuestionRail({
  sections, selectedId, canEditStructure, busy, footer, areas, onSelect, onAddQuestion, onAddSection, onReorderQuestion, onShiftQuestion, onCollapse,
}: {
  sections: DraftSection[]
  selectedId: string | null
  /** Sections and questions may be added; false for a fixed structure or a locked exam. */
  canEditStructure: boolean
  busy: boolean
  /** Extra actions pinned under the question grid, above the colour legend. */
  footer?: ReactNode
  /** Each question's area, for a placement exam: shown beside the question and changed from a menu. */
  areas?: QuestionAreas
  onSelect: (clientId: string) => void
  onAddQuestion: (sectionId: string) => void
  onAddSection: () => void
  onReorderQuestion?: (fromId: string, toId: string) => void
  onShiftQuestion?: (id: string, direction: -1 | 1) => void
  /** Puts the list away; the toolbar then offers to bring it back. */
  onCollapse?: () => void
}) {
  const [onlyUnresolved, setOnlyUnresolved] = useState(false)
  const railRef = useRef<HTMLDivElement>(null)
  const drag = useDragReorder((from, to) => onReorderQuestion?.(from, to), (id, direction) => onShiftQuestion?.(id, direction))
  const canDrag = canEditStructure && !busy && Boolean(onReorderQuestion)

  useEffect(() => {
    const nav = railRef.current?.querySelector('nav')
    const selected = nav?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!nav || !selected) return
    const viewport = nav.getBoundingClientRect()
    const cell = selected.getBoundingClientRect()
    if (cell.top < viewport.top) nav.scrollTop += cell.top - viewport.top - 8
    else if (cell.bottom > viewport.bottom) nav.scrollTop += cell.bottom - viewport.bottom + 8
  }, [selectedId, onlyUnresolved])

  // Numbers run across the whole exam, in the order the questions are saved.
  let counter = 0
  const rows = sections.map((section) => ({
    section,
    cells: section.questions.map((question) => ({ question, number: ++counter, status: questionStatus(question) })),
  }))
  const unresolved = rows.reduce((total, row) => total + row.cells.filter((cell) => cell.status !== 'ok').length, 0)

  return (
    <div ref={railRef} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 px-2 py-2 text-sm">
        {onCollapse && (
          <button type="button" onClick={onCollapse} aria-label="Thu gọn danh sách câu" title="Thu gọn danh sách câu" className={ICON_BUTTON}>
            <ArrowLeft size={18} />
          </button>
        )}
        <strong className="px-1 font-semibold text-text-primary">{counter} câu</strong>
        {areas?.error && <span role="alert" className="min-w-0 truncate text-xs text-badge-error-text">{areas.error}</span>}
        {(unresolved > 0 || onlyUnresolved) && (
          <Checkbox isSelected={onlyUnresolved} onChange={setOnlyUnresolved} className="text-xs text-text-secondary">
            Chỉ câu cần xử lý ({unresolved})
          </Checkbox>
        )}
      </div>

      <ScrollArea as="nav" aria-label="Danh sách câu hỏi" className="flex min-h-0 flex-1 flex-col gap-0.5 px-2 pb-3">
        {rows.map(({ section, cells }, index) => {
          const shown = onlyUnresolved ? cells.filter((cell) => cell.status !== 'ok') : cells
          if ((onlyUnresolved || !canEditStructure) && shown.length === 0) return null
          const startsGroup = section.parentTitle !== null && section.parentTitle !== sections[index - 1]?.parentTitle
          return (
            <div key={section.clientId} className="flex flex-col">
              {startsGroup && <p className="m-0 px-2 pt-3 pb-1 text-xs font-semibold tracking-wide text-text-tertiary uppercase">{section.parentTitle}</p>}
              <QuestionGroup selectedId={cells.some(cell => cell.question.clientId === selectedId) ? selectedId : null}>
                <Heading className="m-0 text-sm">
                  <AriaButton slot="trigger" className="group flex w-full cursor-pointer items-center gap-1.5 rounded-full border-0 bg-transparent py-2 pr-3 pl-1.5 text-left font-medium text-text-primary hover:bg-background-gray-secondary focus-visible:ring-2 focus-visible:ring-input-primary-focus-border focus-visible:outline-none">
                    <ChevronDown size={15} aria-hidden className="shrink-0 -rotate-90 text-icon-tertiary transition-transform group-aria-expanded:rotate-0" />
                    <span className="min-w-0 flex-1 truncate">{section.childTitle ?? section.title}</span>
                    <span className="shrink-0 text-xs font-normal text-text-tertiary tabular-nums">{cells.length}</span>
                  </AriaButton>
                </Heading>
                <DisclosurePanel>
                  {/* The guide line under the chevron, as the outline of an exam in the AI workspace has. */}
                  <div className="relative flex flex-col gap-px pb-1 pl-5 before:absolute before:inset-y-0.5 before:left-3.5 before:w-px before:bg-card-border">
                    {shown.map(({ question, number, status }) => {
                      const sortable = canDrag ? drag.rowProps(question.clientId) : undefined
                      const handle = canDrag ? drag.handleProps(question.clientId, `câu ${number}`, busy) : undefined
                      const row = (
                        <ExamRailRow
                          {...sortable}
                          key={question.clientId}
                          number={number}
                          text={question.questionText}
                          status={status}
                          selected={question.clientId === selectedId}
                          onClick={() => onSelect(question.clientId)}
                          onPointerDown={handle?.onPointerDown}
                          onPointerUp={handle?.onPointerUp}
                          onKeyDown={handle?.onKeyDown}
                          aria-keyshortcuts={canDrag ? 'ArrowUp ArrowDown' : undefined}
                          className={sortable?.className}
                        />
                      )
                      if (!areas || (areas.ready && !question.serverId)) return row
                      // The menu sits on its own line under the row's button, not in it: a button holds no other
                      // control, and the rail is too narrow for the stem and a long area name side by side.
                      return (
                        <div key={question.clientId} className="flex flex-col">
                          {row}
                          <div className="flex min-w-0 pb-1 pl-3">
                            <QuestionAreaCell areas={areas} number={number} serverId={question.serverId} />
                          </div>
                        </div>
                      )
                    })}
                    {canEditStructure && !onlyUnresolved && (
                      <div>
                        <Button appearance="ghost" size="sm" disabled={busy} onClick={() => onAddQuestion(section.clientId)}>
                          <Plus size={14} />Thêm câu hỏi
                        </Button>
                      </div>
                    )}
                  </div>
                </DisclosurePanel>
              </QuestionGroup>
            </div>
          )
        })}
        {canEditStructure && !onlyUnresolved && (
          <div className="px-2 pt-2">
            <Button appearance="outline" size="sm" className="w-full" disabled={busy} onClick={onAddSection}>
              <Plus size={14} />Thêm phần thi
            </Button>
          </div>
        )}
      </ScrollArea>

      {footer && <div className="border-t border-card-border px-4 py-3">{footer}</div>}

      <ul aria-label="Chú thích màu" className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 border-t border-card-border px-4 py-3 text-xs text-text-secondary">
        {LEGEND.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', item.tone)} />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
