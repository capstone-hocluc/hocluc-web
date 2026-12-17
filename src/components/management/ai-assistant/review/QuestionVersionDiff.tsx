import type { ExamQuestionVersion } from '../exam-format'
import DiffText from './DiffText'
import { wordDiff } from './word-diff'

interface Row {
  label: string
  before: string
  after: string
}

function rowsOf(before: ExamQuestionVersion, after: ExamQuestionVersion): Row[] {
  const rows: Row[] = []
  if (before.passage || after.passage) rows.push({ label: 'Ngữ liệu', before: before.passage ?? '', after: after.passage ?? '' })
  rows.push({ label: 'Câu hỏi', before: before.prompt, after: after.prompt })
  const labels = [...new Set([...before.options, ...after.options].map((option) => option.label))].sort()
  const option = (version: ExamQuestionVersion, label: string) => {
    const found = version.options.find((entry) => entry.label === label)
    return found ? `${found.text}${found.correct ? ' (đáp án)' : ''}` : ''
  }
  for (const label of labels) rows.push({ label, before: option(before, label), after: option(after, label) })
  if (before.explanation || after.explanation) {
    rows.push({ label: 'Lời giải', before: before.explanation, after: after.explanation })
  }
  return rows
}

/**
 * A rewritten question beside the words it had before, row by row (passage, question, each option, solution): the
 * words the rewrite took out struck through on the left, those it put in marked on the right.
 */
export default function QuestionVersionDiff({ before, after }: { before: ExamQuestionVersion; after: ExamQuestionVersion }) {
  const rows = rowsOf(before, after)
  return (
    <div role="table" aria-label="So sánh bản cũ và bản mới" className="flex flex-col overflow-hidden rounded-xl border border-card-border">
      <div role="row" className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] bg-background-gray-secondary text-xs font-semibold text-text-secondary">
        <span role="columnheader" className="px-3 py-2" />
        <span role="columnheader" className="px-3 py-2">Bản cũ</span>
        <span role="columnheader" className="px-3 py-2">Bản mới</span>
      </div>
      {rows.map((row) => {
        const diff = wordDiff(row.before, row.after)
        return (
          <div
            key={row.label}
            role="row"
            aria-label={row.label}
            className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)] border-t border-card-border"
          >
            <span role="rowheader" className="px-3 py-2.5 text-xs font-medium text-text-tertiary">{row.label}</span>
            <div role="cell" className="border-l border-card-border px-3 py-2.5">
              {row.before ? <DiffText pieces={diff.before} side="before" /> : <span className="text-sm text-text-tertiary">—</span>}
            </div>
            <div role="cell" className="border-l border-card-border px-3 py-2.5">
              {row.after ? <DiffText pieces={diff.after} side="after" /> : <span className="text-sm text-text-tertiary">—</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
