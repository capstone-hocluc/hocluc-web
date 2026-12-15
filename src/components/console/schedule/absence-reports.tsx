import { useState } from 'react'
import Button from '../button'
import Notice from '../notice'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getPendingAbsenceReports, resolveAbsence } from '../../../services/absenceReportService'
import { getErrorMessage } from '../../../lib/errors'
import { localDateKeyForInstant } from '../../../lib/scheduling'

export default function AbsenceReports({ onOpenDate }: { onOpenDate: (date: string) => void }) {
  const resource = useScheduleResource('pending-absence-reports', getPendingAbsenceReports)
  const [selected, setSelected] = useState<string | null>(null)
  const [resolution, setResolution] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function resolve(id: string) {
    if (!resolution.trim()) { setError('Vui lòng ghi cách xử lý trước khi đóng yêu cầu.'); return }
    setBusy(true); setError('')
    try { await resolveAbsence(id, resolution.trim()); setSelected(null); setResolution(''); resource.reload() }
    catch (e) { setError(getErrorMessage(e)) } finally { setBusy(false) }
  }
  if (resource.status === 'loading') return <p className="text-sm text-text-tertiary">Đang tải báo bận…</p>
  if (resource.status === 'error') return <Notice tone="danger">{resource.errorMessage} <Button size="sm" onClick={resource.reload}>Thử lại</Button></Notice>
  if (!resource.data?.length) return <details className="rounded-lg border border-card-border bg-card-background text-sm">
    <summary className="cursor-pointer px-3 py-2 text-text-secondary">Báo bận · Không có yêu cầu đang chờ</summary>
    <div className="flex items-center justify-between gap-2 border-t border-card-border px-3 py-2"><span className="text-text-tertiary">Không có báo bận đang chờ xử lý.</span><Button size="sm" appearance="outline" onClick={resource.reload}>Làm mới</Button></div>
  </details>
  return <section className="rounded-xl border border-card-border bg-card-background p-5 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold text-text-primary">Báo bận cần xử lý ({resource.data.length})</h2><Button size="sm" appearance="outline" onClick={resource.reload}>Làm mới</Button></div>
    {error && <Notice tone="danger">{error}</Notice>}
    {resource.data.map(report => <div key={report.id} className="border-t border-card-border pt-4 space-y-2">
      <p className="font-medium text-text-primary">{report.classTitle} · {report.teacherName || 'Giảng viên'}</p>
      <p className="text-sm text-text-secondary">{report.courseTitle} · {new Date(report.startTime).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>
      <p className="text-sm text-text-secondary">Lý do: {report.reason}</p>
      <div className="flex flex-wrap gap-2"><Button size="sm" appearance="outline" onClick={() => onOpenDate(localDateKeyForInstant(report.startTime))}>Xem tuần học</Button><Button size="sm" appearance="outline" onClick={() => { setSelected(report.id); setError('') }}>Ghi kết quả xử lý</Button></div>
      {selected === report.id && <div className="space-y-2"><label className="block text-sm" htmlFor={`resolution-${report.id}`}>Đã xử lý như thế nào?</label><textarea id={`resolution-${report.id}`} maxLength={1000} value={resolution} onChange={e => setResolution(e.target.value)} className="w-full rounded-lg border border-card-border bg-card-background p-3 text-sm" /><p className="text-xs text-text-tertiary">Hãy đổi lịch, đổi giảng viên hoặc hủy buổi trước khi ghi kết quả. Nút này không tự thay đổi lịch.</p><Button size="sm" disabled={busy} onClick={() => void resolve(report.id)}>Đánh dấu đã xử lý</Button></div>}
    </div>)}
  </section>
}
