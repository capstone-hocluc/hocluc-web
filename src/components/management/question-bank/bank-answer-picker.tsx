import { useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import { pickBankAnswer, type BankQuestionDetail } from '../../../services/questionBankService'
import Button from '../../console/button'
import Notice from '../../console/notice'

/** The teacher picks the correct option of a question not approved yet: one click per letter, saved at once. */
export default function BankAnswerPicker({ question, onSaved }: { question: BankQuestionDetail; onSaved: () => void }) {
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function pick(label: string) {
    setSaving(label)
    setError('')
    try {
      await pickBankAnswer(question.id, label)
      onSaved()
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chọn đáp án đúng">
        <span className="text-sm text-text-secondary">Chọn đáp án đúng:</span>
        {question.options.map((option) => (
          <Button
            key={option.label}
            size="sm"
            variant={option.correct ? 'success' : 'primary'}
            appearance={option.correct ? 'fill' : 'outline'}
            aria-pressed={option.correct}
            disabled={saving !== null}
            onClick={() => !option.correct && void pick(option.label)}
            className="min-w-10"
          >
            {saving === option.label ? '...' : option.label}
          </Button>
        ))}
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
    </div>
  )
}
