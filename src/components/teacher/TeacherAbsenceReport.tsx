import { useState } from 'react'
import Button from '../console/button'
import Notice from '../console/notice'
import { useScheduleResource } from '../../hooks/useScheduleResource'
import { getMyAbsenceReports, reportAbsence } from '../../services/absenceReportService'
import { getErrorMessage } from '../../lib/errors'

export default function TeacherAbsenceReport({ classId, canReport }: { classId: string; canReport: boolean }) {
  const reports = useScheduleResource('my-absence-reports', getMyAbsenceReports)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const report = reports.data?.find(r => r.liveClassId === classId)
  async function send() {
    if (!reason.trim()) { setError('Vui lòng nhập lý do báo bận.'); return }
    setBusy(true); setError('')
    try { await reportAbsence(classId, reason.trim()); setOpen(false); setReason(''); reports.reload() }
    catch (e) { setError(getErrorMessage(e)) } finally { setBusy(false) }
  }
  return <div className="space-y-3">
    {reports.status === 'error' && <Notice tone="danger">{reports.errorMessage} <Button size="sm" onClick={reports.reload}>Thử lại</Button></Notice>}
    {report && <Notice tone="info">{report.status === 'PENDING' ? 'Báo bận đang chờ Manager xử lý.' : `Báo bận đã xử lý: ${report.resolution || ''}`}</Notice>}
    {canReport && report?.status !== 'PENDING' && reports.status === 'ready' && !open && <Button appearance="outline" onClick={() => setOpen(true)}>Báo bận</Button>}
    {open && <div className="space-y-2"><label htmlFor="absence-reason" className="block text-sm font-medium">Lý do báo bận</label><textarea id="absence-reason" maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} className="w-full rounded-lg border border-card-border bg-card-background p-3 text-sm" /><p className="text-xs text-text-tertiary">Lịch học vẫn giữ nguyên cho đến khi Manager xử lý.</p>{error && <Notice tone="danger">{error}</Notice>}<div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void send()}>Gửi cho Manager</Button><Button size="sm" appearance="outline" disabled={busy} onClick={() => setOpen(false)}>Hủy</Button></div></div>}
  </div>
}
