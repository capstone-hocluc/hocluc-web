import { useEffect, useState } from 'react'
import DropdownField from '../../ui/DropdownField'
import Button from '../../ui/Button'
import { getGoalChoices, type GoalEntry } from '../../../services/learningGoalService'

export interface LearningGoalSelection {
  universityId: string | null
  majorId: string | null
  university: string
  major: string
}

export default function LearningGoalFields({ value, onChange, disabled }: {
  value: LearningGoalSelection; onChange: (next: LearningGoalSelection) => void; disabled: boolean
}) {
  const [universities, setUniversities] = useState<GoalEntry[]>([])
  const [majorList, setMajorList] = useState<{ universityId: string; items: GoalEntry[] } | null>(null)
  const [error, setError] = useState('')
  const [majorError, setMajorError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let cancelled = false
    getGoalChoices('universities').then(items => { if (!cancelled) { setUniversities(items); setError('') } })
      .catch(() => { if (!cancelled) setError('Chưa tải được danh sách trường. Mục tiêu đã lưu vẫn được giữ.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [retry])
  useEffect(() => {
    if (!value.universityId) return
    let cancelled = false
    const parent = value.universityId
    getGoalChoices('majors', parent).then(items => { if (!cancelled) { setMajorList({ universityId: parent, items }); setMajorError('') } })
      .catch(() => { if (!cancelled) setMajorError('Chưa tải được ngành của trường đã chọn.') })
    return () => { cancelled = true }
  }, [value.universityId, retry])
  const majors = majorList?.universityId === value.universityId ? majorList.items : []
  const options = (items: GoalEntry[]) => [{ id: 'none', label: 'Chưa xác định' }, ...items.map(item => ({ id: item.id, label: item.name, searchText: `${item.code} ${item.name}` }))]
  return <div className="space-y-3">
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><p className="text-sm font-semibold">Trường đại học mục tiêu</p>
        <DropdownField ariaLabel="Trường đại học mục tiêu" options={options(universities)} value={value.universityId ?? (value.university ? 'legacy' : 'none')}
          selectedLabel={value.university || 'Chưa xác định'} placeholder="Chọn trường" isSearchable searchPlaceholder="Tìm tên hoặc mã trường…" isLoading={loading} isError={Boolean(error)} isDisabled={disabled}
          onChange={id => {
            const selected = universities.find(item => item.id === id)
            const changed = !selected || selected.id !== value.universityId
            setMajorError('')
            onChange({ universityId: selected?.id ?? null, university: selected?.name ?? '', majorId: changed ? null : value.majorId, major: changed ? '' : value.major })
          }} />
      </div>
      <div className="space-y-2"><p className="text-sm font-semibold">Ngành học mục tiêu</p>
        <DropdownField ariaLabel="Ngành học mục tiêu" options={options(majors)} value={value.majorId ?? (value.major ? 'legacy' : 'none')}
          selectedLabel={value.major || 'Chưa xác định'} placeholder="Chọn ngành" isSearchable searchPlaceholder="Tìm tên hoặc mã ngành…" isDisabled={disabled || !value.universityId}
          isLoading={Boolean(value.universityId) && majorList?.universityId !== value.universityId && !majorError} isError={Boolean(majorError)}
          onChange={id => { const selected = majors.find(item => item.id === id); onChange({ ...value, majorId: selected?.id ?? null, major: selected?.name ?? '' }) }} />
        {!value.universityId && <p className="text-xs text-text-body">Chọn trường để xem ngành học.</p>}
      </div>
    </div>
    {(error || majorError) && <div className="flex items-center gap-2 text-sm text-danger" role="alert"><span>{error || majorError}</span><Button appearance="outline" disabled={disabled} onClick={() => { setLoading(true); setRetry(count => count + 1) }}>Tải lại</Button></div>}
    {!value.universityId && value.university && <p className="text-xs text-text-body">Mục tiêu cũ vẫn được giữ. Bạn có thể chọn lại từ danh mục trường và ngành.</p>}
  </div>
}
