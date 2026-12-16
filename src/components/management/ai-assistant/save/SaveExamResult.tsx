import type { ReactNode } from 'react'
import { quizTypeLabel } from '../../../../lib/quiz-types'
import Status, { type StatusTone } from '../../../console/status'
import type { SaveOutcome } from './save-exam'

interface Line {
  id: string
  reason: string | null
}

/** Each step of a save: what it did, or what went wrong, with the questions it left out and why. */
export default function SaveExamResult({ outcome, numberOf }: { outcome: SaveOutcome; numberOf: Map<string, number> }) {
  const { quiz, bank, publish } = outcome
  const label = (id: string) => `Câu ${numberOf.get(id) ?? '?'}`
  const bankSaved = bank.state === 'done' ? bank.value.filter((item) => item.result === 'SAVED').length : 0
  const bankHad = bank.state === 'done' ? bank.value.filter((item) => item.result === 'ALREADY_SAVED').length : 0
  const bankSkipped = bank.state === 'done' ? bank.value.filter((item) => item.result === 'SKIPPED') : []

  return (
    <ul className="m-0 flex flex-col gap-4 p-0 text-sm text-text-primary">
      {quiz.state !== 'skipped' && (
        <Step
          title="Tạo đề"
          tone={quiz.state === 'done' ? 'success' : 'danger'}
          status={quiz.state === 'done' ? `Đã tạo, ${quiz.value.questionCount} câu` : 'Chưa tạo được'}
          detail={
            quiz.state === 'done'
              ? `${quizTypeLabel(quiz.value.type)} “${quiz.value.title}”`
              : quiz.error
          }
          lines={quiz.state === 'done' ? quiz.value.skipped.map((item) => ({ id: item.itemId, reason: item.reason })) : []}
          label={label}
        />
      )}
      {quiz.state !== 'skipped' && (
        <Step
          title="Học sinh"
          tone={publish.state === 'done' ? 'success' : publish.state === 'failed' ? 'danger' : 'neutral'}
          status={
            publish.state === 'done' ? 'Đang mở cho học sinh' : publish.state === 'failed' ? 'Chưa mở được' : 'Để nháp'
          }
          detail={publish.state === 'failed' ? publish.error : null}
          lines={[]}
          label={label}
        />
      )}
      {bank.state !== 'skipped' && (
        <Step
          title="Ngân hàng câu hỏi"
          tone={bank.state === 'failed' ? 'danger' : bankSkipped.length > 0 ? 'warning' : 'success'}
          status={
            bank.state === 'failed'
              ? 'Chưa lưu được'
              : [`Đã lưu ${bankSaved} câu`, bankHad > 0 && `${bankHad} câu đã có sẵn`].filter(Boolean).join(', ')
          }
          detail={bank.state === 'failed' ? bank.error : null}
          lines={bankSkipped.map((item) => ({ id: item.itemId, reason: item.reason }))}
          label={label}
        />
      )}
    </ul>
  )
}

function Step({ title, tone, status, detail, lines, label }: {
  title: string
  tone: StatusTone
  status: string
  detail: ReactNode
  /** Questions the step left out, with why. */
  lines: Line[]
  label: (id: string) => string
}) {
  return (
    <li className="flex list-none flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{title}</strong>
        <Status tone={tone}>{status}</Status>
      </div>
      {detail && <p className="m-0 text-text-secondary">{detail}</p>}
      {lines.length > 0 && (
        <ul className="m-0 flex flex-col gap-1 p-0 text-text-secondary">
          {lines.map((line) => (
            <li key={line.id} className="list-none">
              <strong className="text-text-primary">{label(line.id)}:</strong> {line.reason}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
