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
import { ChevronDown, ChevronRight } from '../../console/icons'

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
    <li className="flex flex-col gap-1.5 py-2.5">
      <div className="flex items-start gap-2 text-sm">
        <strong className="w-5 shrink-0">{letter}</strong>
        <span className="min-w-0 flex-1 break-words text-text-primary">{text ? <MathText>{text}</MathText> : null}</span>
        <StatusBadge tone={label.source === 'MANUAL' ? 'info' : label.errorCode || label.microSkillCode ? 'success' : 'neutral'}>
          {sourceText(label)}
        </StatusBadge>
        {!editing && (
          <Button type="button" size="sm" appearance="ghost" aria-label={`Sửa nhãn đáp án ${letter}`}
            disabled={choices.errorCodes.length === 0 && choices.microSkills.length === 0}
            onClick={() => {
              setErrorCode(label.errorCode ?? '')
              setMicroSkill(label.microSkillCode ?? '')
              setError('')
              setEditing(true)
            }}>Sửa</Button>
        )}
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 pl-7 text-xs">
        <dt className="text-text-tertiary">Lỗi</dt>
        <dd className="m-0 min-w-0 break-words text-text-primary">{label.errorCodeName ?? label.errorCode ?? '—'}</dd>
        <dt className="text-text-tertiary">Micro skill</dt>
        <dd className="m-0 min-w-0 break-words text-text-primary">{label.microSkillName ?? label.microSkillCode ?? '—'}</dd>
      </dl>
      {editing && (
        <div className="flex flex-col gap-2 pl-7">
          <select aria-label={`Lỗi sai của đáp án ${letter}`} className={fieldControlClass} value={errorCode} disabled={busy}
            onChange={event => setErrorCode(event.target.value)}>
            <option value="">Không có lỗi</option>
            {choices.errorCodes.map(item => <option key={item.code} value={item.code} title={item.description ?? undefined}>{item.nameVi}</option>)}
          </select>
          <select aria-label={`Micro skill của đáp án ${letter}`} className={fieldControlClass} value={microSkill} disabled={busy}
            onChange={event => setMicroSkill(event.target.value)}>
            <option value="">Không có micro skill</option>
            {choices.microSkills.map(item => <option key={item.code} value={item.code}>{item.code} · {item.nameVi}</option>)}
          </select>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" size="sm" appearance="ghost" disabled={busy} onClick={() => setEditing(false)}>Hủy</Button>
            <Button type="button" size="sm" appearance="outline" disabled={busy}
              onClick={() => void save({ errorCode: null, microSkillCode: null })}>Để AI gắn lại</Button>
            <Button type="button" size="sm" disabled={busy || (!errorCode && !microSkill)}
              onClick={() => void save({ errorCode: errorCode || null, microSkillCode: microSkill || null })}>Lưu</Button>
          </div>
        </div>
      )}
      {error && <span className="pl-7 text-xs text-badge-error-text" role="alert">{error}</span>}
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

  const toggle = (
    <button type="button" aria-expanded={open} onClick={() => { if (open) setOpen(false); else { setOpen(true); void load() } }}
      className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium text-primary-text hover:underline focus-visible:underline">
      Micro skill đáp án sai
      {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
    </button>
  )
  if (!open) return <div className="w-full border-t border-card-border pt-2">{toggle}</div>

  const options = [...(data?.labels ?? [])].sort((a, b) => a.sequence - b.sequence)
  return (
    <div className="w-full border-t border-card-border pt-2">
      {toggle}
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-xs text-text-tertiary">{data?.choices.patternName}</span>
        <Button type="button" size="sm" appearance="ghost" disabled={loading} onClick={() => void load()}>Tải lại</Button>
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
