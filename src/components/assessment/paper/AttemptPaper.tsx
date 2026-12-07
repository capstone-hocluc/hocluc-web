import type { ReactNode, SyntheticEvent } from 'react'
import type { QuizPaperGroup, QuizPaperSection, QuizQuestion } from '../../../services/assessmentService'
import { showInfoToast } from '../../../lib/toastBus'
import { cn } from '../../../lib/cn'
import PaperBrand from '../../management/quiz/PaperBrand'
import { sharedHeading } from '../../management/quiz/paper-layout'
import '../../management/quiz/quiz-paper.css'
import { paperBlocks } from './paper-blocks'
import PaperText from './PaperText'
import styles from './AttemptPaper.module.css'

interface AttemptPaperProps {
  title: string
  /** How large the sheet is drawn, 1 being its printed size. */
  zoom?: number
  durationMinutes?: number | null
  /** The line under the title, in place of the time and the number of questions. */
  meta?: string
  questions: QuizQuestion[]
  /** The number each question has on the whole paper, when the sheet shows only some of them. */
  numbers?: Map<string, number>
  sections?: QuizPaperSection[]
  groups?: QuizPaperGroup[]
  /** One question, given its 0-based place on the sheet. */
  renderQuestion: (question: QuizQuestion, index: number) => ReactNode
  /** After the last question (the submit button). */
  footer?: ReactNode
}

const block = (event: SyntheticEvent) => event.preventDefault()
const refuseCopy = (event: SyntheticEvent) => {
  event.preventDefault()
  showInfoToast('Đề thi không cho phép sao chép.')
}

/**
 * The paper as it would be printed on A4: parts, shared passages, then each question with its options. Its text
 * cannot be selected, copied, dragged out or printed from here. That only deters: a screenshot still works.
 */
function AttemptPaper({ title, zoom = 1, durationMinutes, meta, questions, numbers, sections, groups, renderQuestion, footer }: AttemptPaperProps) {
  const line = meta ?? [durationMinutes ? `Thời gian làm bài: ${durationMinutes} phút` : null, `${questions.length} câu`]
    .filter(Boolean).join(' · ')
  const numberOf = (item: { question: QuizQuestion; index: number }) => numbers?.get(item.question.id) ?? item.index + 1

  return (
    <div className={cn('quiz-paper', styles.sheet)} style={zoom === 1 ? undefined : { zoom }}
      onCopy={refuseCopy} onCut={refuseCopy} onContextMenu={block} onDragStart={block}>
      <PaperBrand content="own" showCopyright={false} />
      <h1>{title}</h1>
      <p className="quiz-paper-meta">{line}</p>

      {paperBlocks(questions, sections, groups).map((entry) => {
        if (entry.kind === 'heading') {
          return entry.level === 2 ? <h2 key={entry.key}>{entry.title}</h2> : <h3 key={entry.key}>{entry.title}</h3>
        }
        if (entry.kind === 'question') {
          return <div key={entry.key}>{renderQuestion(entry.item.question, entry.item.index)}</div>
        }
        const first = numberOf(entry.items[0])
        const last = numberOf(entry.items[entry.items.length - 1])
        return (
          <div key={entry.key} className="quiz-paper-group">
            <p className="quiz-paper-group-title">{entry.group.instruction?.trim() || sharedHeading(first, last)}</p>
            {entry.group.passage && <PaperText text={entry.group.passage} className="quiz-paper-passage" />}
            {entry.group.imageUrl && <img src={entry.group.imageUrl} alt={`Hình minh hoạ cho câu ${first}`} draggable={false} />}
            {entry.items.map((item) => <div key={item.question.id}>{renderQuestion(item.question, item.index)}</div>)}
          </div>
        )
      })}

      <p className="quiz-paper-end">--- HẾT ---</p>
      {footer}
    </div>
  )
}

export default AttemptPaper
