import { useAiAssistant, type EmbeddedScope } from '../../../hooks/useAiAssistant'
import type { AiDraftQuestion } from '../../../services/aiAssistantService'
import Button from '../../console/button'
import EmbeddedAssistantDock from '../ai-assistant/EmbeddedAssistantDock'
import { usableDraftQuestions } from './bank-assistant-draft'
import { BANK_DOCK_BOX } from './bank-dock-box'

const SCOPE: EmbeddedScope = {}

/** The first words of a question, formulas left as their source: enough to tell the questions apart. */
const preview = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 80)

/**
 * The AI assistant beside the bank's question editor: the author asks for a question in words, and puts the one they
 * want into the editor, where they check it, choose its subject and save it as any question they wrote.
 */
export default function BankAssistantDock({ open, docked, busy, onClose, onUse }: {
  open: boolean
  docked: boolean
  busy: boolean
  onClose: () => void
  /** A question the assistant wrote is taken into the editor. */
  onUse: (question: AiDraftQuestion) => void
}) {
  const chat = useAiAssistant(undefined, undefined, SCOPE)
  const loading = chat.conversationsLoading || chat.draftLoading
  const questions = chat.running || loading ? [] : usableDraftQuestions(chat.draftItems)

  return (
    <EmbeddedAssistantDock chat={chat} open={open} docked={docked} busy={busy}
      greeting="Bạn muốn soạn câu hỏi nào?"
      confirmDescription="Soạn xong, bạn chọn câu muốn đưa vào ô soạn."
      dockedClassName={BANK_DOCK_BOX}
      onClose={onClose}
      footer={questions.length > 0 && (
        <ul aria-label="Câu hỏi AI đã soạn" className="m-0 flex max-h-44 shrink-0 list-none flex-col gap-1 overflow-y-auto border-t border-card-border px-3 py-2">
          {questions.map((item, index) => (
            <li key={item.id}>
              <Button appearance="outline" size="sm" className="w-full justify-start gap-2" disabled={busy}
                aria-label={`Đưa câu ${index + 1} vào ô soạn`} onClick={() => onUse(item.question)}>
                <span className="shrink-0">Dùng câu {index + 1}</span>
                <span className="truncate font-normal text-text-tertiary">{preview(item.question.text)}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    />
  )
}
