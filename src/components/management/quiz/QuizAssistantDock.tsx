import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useAiAssistant } from '../../../hooks/useAiAssistant'
import Button from '../../console/button'
import Notice from '../../console/notice'
import EmbeddedAssistantDock from '../ai-assistant/EmbeddedAssistantDock'
import SheetWriting from '../ai-assistant/SheetWriting'
import type { AiExamSheet } from '../../../services/aiAssistantService'
import type { QuizSheetHandle } from './sheet/QuizDocSheet'
import { useQuizAssistantSheet } from './use-quiz-assistant-sheet'

// A quiz's starters name no subject: the assistant knows the quiz's course, chapter and lesson.
const STARTERS = [
  { label: 'Thêm 5 câu mức trung bình', prompt: 'Soạn thêm 5 câu mức trung bình, kèm lời giải.' },
  { label: 'Thêm 3 câu vận dụng', prompt: 'Soạn thêm 3 câu vận dụng, kèm lời giải chi tiết.' },
  { label: 'Viết lời giải chi tiết', prompt: 'Viết lời giải chi tiết cho các câu trong bài.' },
]

interface Props {
  quizId: string
  open: boolean
  docked: boolean
  busy: boolean
  /** Why questions cannot be added to the quiz now; empty when they can. */
  blockedReason: string
  feedback?: ReactNode
  /** The quiz's sheet the assistant writes on, once it is open. */
  sheet: QuizSheetHandle | null
  /** The sheet's scrolling area, and a place in it for the "Theo dõi AI đang viết" button. */
  scroller: RefObject<HTMLElement | null>
  writingSlot: HTMLElement | null
  readSheet: () => AiExamSheet
  onClose: () => void
  onNotice: (message: string) => void
}

/** The AI assistant beside a quiz being edited: it writes its questions straight onto the quiz's sheet. */
export default function QuizAssistantDock({
  quizId, open, docked, busy, blockedReason, feedback, sheet, scroller, writingSlot, readSheet, onClose, onNotice,
}: Props) {
  const chat = useAiAssistant(undefined, undefined, { quizId, readSheet })
  const writing = useQuizAssistantSheet({ chat, sheet, quizId, blockedReason, onNotice })
  const problem = writing.unconfirmed ?? writing.failed ?? (chat.draftItems.length > 0 && blockedReason ? blockedReason : null)

  return (
    <>
      {writingSlot && createPortal(
        <SheetWriting editor={sheet?.editor ?? null} run={chat.runStore} scroller={scroller}
          following={chat.running && Boolean(sheet?.editor)} raised={false} />,
        writingSlot,
      )}
      <EmbeddedAssistantDock chat={chat} open={open} docked={docked} busy={busy || writing.landing}
        greeting="Thầy cô muốn soạn câu hỏi nào cho bài này?" starters={STARTERS}
        placeholder="Ví dụ: Thêm 5 câu mức trung bình, kèm lời giải…"
        confirmDescription="Các câu soạn xong được viết thêm vào cuối bài."
        actions={{ onDownload: writing.download, onAnswerKey: writing.writeKey }}
        dockedClassName="flex w-[var(--console-docked-sheet-width,min(460px,36vw))] shrink-0 border-l border-card-border"
        onClose={onClose}
        footer={(feedback || problem) && (
          <div className="flex shrink-0 flex-col gap-1 border-t border-card-border px-3 py-2">
            {feedback}
            {problem && (
              <Notice tone="danger" role="alert">
                {problem}
                {writing.unconfirmed ? (
                  <Button size="sm" appearance="outline" onClick={writing.confirm}>Tải lại bài</Button>
                ) : writing.failed && (
                  <Button size="sm" appearance="outline" onClick={writing.retry}>Thử lại</Button>
                )}
              </Notice>
            )}
          </div>
        )}
      />
    </>
  )
}
