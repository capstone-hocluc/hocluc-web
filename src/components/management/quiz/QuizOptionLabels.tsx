import { useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import {
  getQuizOptionChoices,
  getQuizOptionLabels,
  setQuizOptionLabel,
  type QuizOptionChoices,
  type QuizOptionLabel,
} from '../../../services/quizLabelService'
import { fieldControlClass } from '../../console/form-field'
import Button from '../../console/button'
import StatusBadge from '../../console/status'
import MathText from '../../ui/MathText'

const LETTERS = 'ABCDEFGHIJ'

function sourceText(label: QuizOptionLabel) {
  if (label.source === 'MANUAL') return 'Thủ công'
  if (label.source === 'JEV') return label.errorCode || label.microSkillCode ? 'AI' : 'AI không chắc'
  return 'Chờ AI'
}

function OptionRow({ quizId, letter, text, label, choices, onChanged }: {
  quizId: string
  letter: string
  text?: string
  label: QuizOptionLabel
  choices: QuizOptionChoices
  onChanged: (label: QuizOptionLabel) => void
}) {
  const [editing, setEditing] = useState(false)
  const [errorCode, setErrorCode] = useState('')
  const [microSkill, setMicroSkill] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async (body: { errorCode: string | null; microSkillCode: string | null }) => {
    setBusy(true)
    setError('')
    try {
      onChanged(await setQuizOptionLabel(quizId, label.questionId, label.optionId, body))
      setEditing(false)
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col gap-1.5 py-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <strong className="w-6">{letter}</strong>
        {text && <span className="max-w-60 truncate text-text-primary"><MathText>{text}</MathText></span>}
        <StatusBadge tone={label.source === 'MANUAL' ? 'info' : label.errorCode || label.microSkillCode ? 'success' : 'neutral'}>
          {sourceText(label)}
        </StatusBadge>
        <span className="min-w-0 flex-1 text-text-secondary">
          <span className="text-text-primary">Lỗi:</span> {label.errorCodeName ?? label.errorCode ?? '—'}
          <span className="ml-3 text-text-primary">Micro skill:</span> {label.microSkillName ?? label.microSkillCode ?? '—'}
        </span>
        {!editing && (
          <Button type="button" size="sm" appearance="ghost" disabled={choices.errorCodes.length === 0 && choices.microSkills.length === 0}
            onClick={() => {
              setErrorCode(label.errorCode ?? '')
              setMicroSkill(label.microSkillCode ?? '')
              setError('')
              setEditing(true)
            }}>Sửa</Button>
        )}
      </div>
      {editing && (
        <div className="flex flex-wrap items-center gap-2 pl-8">
          <select aria-label={`Lỗi sai của đáp án ${letter}`} className={`${fieldControlClass} !w-64`} value={errorCode} disabled={busy}
            onChange={event => setErrorCode(event.target.value)}>
            <option value="">Không có lỗi</option>
            {choices.errorCodes.map(item => <option key={item.code} value={item.code} title={item.description ?? undefined}>{item.nameVi}</option>)}
          </select>
          <select aria-label={`Micro skill của đáp án ${letter}`} className={`${fieldControlClass} !w-64`} value={microSkill} disabled={busy}
            onChange={event => setMicroSkill(event.target.value)}>
            <option value="">Không có micro skill</option>
            {choices.microSkills.map(item => <option key={item.code} value={item.code}>{item.code} · {item.nameVi}</option>)}
          </select>
          <Button type="button" size="sm" disabled={busy || (!errorCode && !microSkill)}
            onClick={() => void save({ errorCode: errorCode || null, microSkillCode: microSkill || null })}>Lưu</Button>
          <Button type="button" size="sm" appearance="outline" disabled={busy}
            onClick={() => void save({ errorCode: null, microSkillCode: null })}>Để AI gắn lại</Button>
          <Button type="button" size="sm" appearance="ghost" disabled={busy} onClick={() => setEditing(false)}>Hủy</Button>
        </div>
      )}
      {error && <span className="pl-8 text-xs text-badge-error-text" role="alert">{error}</span>}
    </li>
  )
}

/**
 * The wrong options of one question and what each says about a student who picks it: the trap (error code) and the
 * micro-skill missing. The review sends that student back to the video minute of the micro-skill.
 */
export default function QuizOptionLabels({ quizId, questionId, optionTexts }: {
  quizId: string
  questionId: string
  optionTexts?: Record<string, string>
}) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<{ labels: QuizOptionLabel[]; choices: QuizOptionChoices } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [all, choices] = await Promise.all([getQuizOptionLabels(quizId), getQuizOptionChoices(quizId, questionId)])
      setData({ labels: all.filter(item => item.questionId === questionId), choices })
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setLoading(false)
    }
  }

  if (!open) {
    return (
      <Button type="button" size="sm" appearance="ghost" onClick={() => { setOpen(true); void load() }}>
        Micro skill đáp án sai
      </Button>
    )
  }

  const options = [...(data?.labels ?? [])].sort((a, b) => a.sequence - b.sequence)
  return (
    <div className="mb-2 w-full rounded-lg border border-card-border px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-text-primary">
          Micro skill đáp án sai{data?.choices.patternName ? ` · ${data.choices.patternName}` : ''}
        </span>
        <span className="flex gap-1">
          <Button type="button" size="sm" appearance="ghost" disabled={loading} onClick={() => void load()}>Tải lại</Button>
          <Button type="button" size="sm" appearance="ghost" onClick={() => setOpen(false)}>Đóng</Button>
        </span>
      </div>
      {loading && !data && <p className="py-2 text-xs text-text-tertiary">Đang tải...</p>}
      {error && <p className="py-2 text-xs text-badge-error-text" role="alert">{error}</p>}
      {data && (
        !data.choices.patternCode
          ? <p className="py-2 text-xs text-text-tertiary">Câu chưa có dạng câu (pattern). Gắn kỹ năng cho câu trước, rồi chạy gắn nhãn.</p>
          : options.every(item => item.correct)
            ? <p className="py-2 text-xs text-text-tertiary">Câu không có đáp án sai để gắn nhãn.</p>
            : (
              <ul className="divide-y divide-card-border">
                {options.map((label, index) => !label.correct && (
                  <OptionRow key={label.optionId} quizId={quizId} letter={LETTERS[index] ?? String(index + 1)}
                    text={optionTexts?.[label.optionId]} label={label}
                    choices={data.choices}
                    onChanged={changed => setData(current => current && {
                      ...current,
                      labels: current.labels.map(item => item.optionId === changed.optionId ? changed : item),
                    })} />
                ))}
              </ul>
            )
      )}
    </div>
  )
}
