import { useState } from 'react'
import { useScheduleResource } from './useScheduleResource'
import {
  createLiveQuota,
  getEligibleTeachers,
  getLiveQuotaOptions,
  quotaErrorMessage,
  updateLiveQuota,
  type EligibleTeacher,
} from '../services/liveQuotaService'
import { getErrorMessage } from '../lib/errors'
import { localToday } from '../lib/scheduling'
import { sharesTotal, type QuotaShares } from '../components/management/live-quota/quota-shares'

export interface LiveQuotaFormState {
  courseId: string
  phaseId: string
  subjectId: string
  startsOn: string
  endsOn: string
  shares: QuotaShares
}

const BLANK: LiveQuotaFormState = {
  courseId: '',
  phaseId: '',
  subjectId: '',
  startsOn: localToday(),
  endsOn: '',
  shares: {},
}

/** The create and edit dialogs share this: options, eligible teachers, validation and the two saves. */
export function useLiveQuotaForm(
  initial: Partial<LiveQuotaFormState>,
  weeklyCap: number,
  /** Names of the teachers already holding a share, from the quota being edited. */
  shareNames: Record<string, string> = {}
) {
  const [form, setForm] = useState<LiveQuotaFormState>({ ...BLANK, ...initial })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const optionsResource = useScheduleResource(
    form.courseId ? `live-quota-options:${form.courseId}` : null,
    () => getLiveQuotaOptions(form.courseId)
  )
  const teachersResource = useScheduleResource(
    form.subjectId ? `live-quota-teachers:${form.subjectId}` : null,
    () => getEligibleTeachers(form.subjectId)
  )

  const options = optionsResource.data ?? { phases: [], subjects: [] }
  // A teacher already holding a share stays selectable even when they are no longer eligible.
  const teachers: EligibleTeacher[] = [
    ...(teachersResource.data ?? []),
    ...Object.keys(form.shares)
      .filter((teacherId) => !(teachersResource.data ?? []).some((item) => item.teacherId === teacherId))
      .map((teacherId) => ({ teacherId, name: shareNames[teacherId] ?? 'Giảng viên đã giao', email: '' })),
  ]

  const patch = (next: Partial<LiveQuotaFormState>) => setForm((current) => ({ ...current, ...next }))

  const setCourseId = (courseId: string) => patch({ courseId, phaseId: '', subjectId: '', shares: {} })
  const setPhaseId = (phaseId: string) => patch({ phaseId })
  const setSubjectId = (subjectId: string) => patch({ subjectId, shares: {} })

  const total = sharesTotal(form.shares)

  /** '' when the form can be sent. */
  function validate(): string {
    if (!form.courseId || !form.phaseId || !form.subjectId) return 'Chọn khóa học, giai đoạn và môn học.'
    if (!form.startsOn) return 'Chọn ngày bắt đầu.'
    if (form.endsOn && form.endsOn < form.startsOn) return 'Ngày kết thúc phải sau ngày bắt đầu.'
    if (!Object.keys(form.shares).length) return 'Giao chỉ tiêu cho ít nhất một giảng viên.'
    if (total > weeklyCap) return `Tổng số buổi mỗi tuần không vượt quá ${weeklyCap}.`
    return ''
  }

  const payload = () => ({
    startsOn: form.startsOn,
    endsOn: form.endsOn || null,
    teachers: Object.entries(form.shares).map(([teacherId, weeklySessions]) => ({ teacherId, weeklySessions })),
  })

  async function submit(run: () => Promise<unknown>, onSaved: (message: string) => void, done: string) {
    const invalid = validate()
    setError(invalid)
    if (invalid) return
    setBusy(true)
    try {
      await run()
      onSaved(done)
    } catch (e) {
      setError(quotaErrorMessage(e, getErrorMessage(e)))
    } finally {
      setBusy(false)
    }
  }

  const create = (onSaved: (message: string) => void) =>
    submit(
      () =>
        createLiveQuota({
          courseId: form.courseId,
          phaseId: form.phaseId,
          subjectId: form.subjectId,
          ...payload(),
        }),
      onSaved,
      'Đã tạo chỉ tiêu.'
    )

  const update = (quotaId: string, onSaved: (message: string) => void) =>
    submit(() => updateLiveQuota(quotaId, payload()), onSaved, 'Đã lưu chỉ tiêu.')

  return {
    form,
    patch,
    setCourseId,
    setPhaseId,
    setSubjectId,
    options,
    optionsLoading: optionsResource.status === 'loading',
    teachers,
    teachersLoading: teachersResource.status === 'loading',
    total,
    busy,
    error,
    create,
    update,
  }
}
