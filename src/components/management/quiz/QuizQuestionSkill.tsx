import { useState } from 'react'
import { getErrorMessage } from '../../../lib/errors'
import { setQuestionLabel } from '../../../services/quizLabelService'
import { fieldControlClass } from '../../console/form-field'
import Button from '../../console/button'
import StatusBadge from '../../console/status'
import { Skeleton } from '../../tailgrids/core/skeleton'
import type { QuizLabelResource } from './useQuizLabels'
import QuizOptionLabels from './QuizOptionLabels'

export default function QuizQuestionSkill({ quizId, questionId, resource, optionTexts }: {
  quizId: string
  questionId: string
  resource: QuizLabelResource
  /** The words of each option by id, where the paper itself is not in view. */
  optionTexts?: Record<string, string>
}) {
  const [editing, setEditing] = useState(false)
  const [pattern, setPattern] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const label = resource.data?.labels.find(item => item.questionId === questionId)
  const patterns = resource.data?.patterns ?? []
  const skill = label?.microSkillCode ?? label?.primarySkillCode
  const description = label?.state === 'STALE' ? 'Cần gắn lại kỹ năng' :
    skill ? `${skill}${label?.counts ? '' : ' · Chờ duyệt'}` :
      label ? 'Không tìm được kỹ năng' : 'Chưa gắn kỹ năng'

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      const changed = await setQuestionLabel(quizId, questionId, pattern || null)
      resource.setData(current => current && {
        ...current,
        labels: [...current.labels.filter(item => item.questionId !== questionId), changed],
      })
      setEditing(false)
    } catch (failure) {
      setError(getErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  if (resource.status === 'loading' && !resource.data) return <Skeleton className="h-6 w-28" aria-label="Đang tải nhãn kỹ năng" />
  if (!resource.data) return null
  return (
    <section aria-label="Nhãn kỹ năng" className="flex flex-col gap-2 rounded-lg border border-card-border p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-xs text-text-tertiary">Kỹ năng</span>
          <StatusBadge tone={label?.counts ? 'success' : 'warning'}>{description}</StatusBadge>
        </div>
        {!editing && (patterns.length > 0 || label) && (
          <Button type="button" size="sm" appearance="ghost" onClick={() => {
            setPattern(patterns.some(item => item.code === label?.patternCode) ? label?.patternCode ?? '' : '')
            setError('')
            setEditing(true)
          }}>Sửa nhãn</Button>
        )}
      </div>
      {editing && (
        <div className="flex flex-col gap-2">
          <select aria-label="Dạng câu để gắn kỹ năng" className={fieldControlClass} value={pattern} disabled={busy}
            onChange={event => setPattern(event.target.value)}>
            <option value="">Bỏ nhãn</option>
            {patterns.map(item => <option key={item.code} value={item.code}>{item.subject} · {item.name}</option>)}
          </select>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" appearance="ghost" disabled={busy} onClick={() => setEditing(false)}>Hủy</Button>
            <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>Lưu nhãn</Button>
          </div>
        </div>
      )}
      {error && <span className="text-xs text-badge-error-text" role="alert">{error}</span>}
      {label?.state === 'LABELLED' && label.patternCode && !editing && <QuizOptionLabels quizId={quizId} questionId={questionId} optionTexts={optionTexts} />}
    </section>
  )
}
