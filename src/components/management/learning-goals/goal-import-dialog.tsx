import { useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import DataTable from '../../console/data-table'
import FileField from '../../console/file-field'
import Notice from '../../console/notice'
import { getErrorMessage } from '../../../lib/errors'
import { downloadGoalTemplate, importGoals, type GoalImportResult } from '../../../services/learningGoalService'

export default function GoalImportDialog({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<GoalImportResult | null>(null)
  async function run(action: () => Promise<void>) {
    setBusy(true); setError('')
    try { await action() } catch (reason) { setError(getErrorMessage(reason)) } finally { setBusy(false) }
  }
  async function submit() {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 5 * 1024 * 1024 || !file.size) { setError('Chọn file .xlsx không rỗng, tối đa 5 MB.'); return }
    await run(async () => {
      const imported = await importGoals(file)
      setResult(imported)
      if (!imported.errors.length) onImported()
    })
  }
  return <ConsoleDialog open title="Nhập trường và ngành từ Excel" maxWidth={760} onClose={onClose} dismissable={!busy}
    footer={<><Button appearance="outline" disabled={busy} onClick={onClose}>Đóng</Button><Button disabled={busy || !file} onClick={() => void submit()}>{busy ? 'Đang kiểm tra…' : 'Nhập file'}</Button></>}>
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Điền hai sheet Universities và Majors theo mẫu. Mã đã tồn tại được bỏ qua; file có lỗi sẽ không lưu dòng nào.</p>
      <Button appearance="outline" disabled={busy} onClick={() => void run(downloadGoalTemplate)}>Tải file mẫu</Button>
      <FileField value={file} onChange={next => { setFile(next); setResult(null); setError('') }} disabled={busy} accept=".xlsx" ariaLabel="File Excel trường và ngành" placeholder="Chọn hoặc kéo file .xlsx vào đây · Tối đa 5 MB" />
      {error && <Notice tone="danger"><span role="alert">{error}</span></Notice>}
      {result && (result.errors.length ? <>
        <Notice tone="danger"><span role="alert">File có {result.errors.length} lỗi. Chưa lưu dữ liệu; hãy sửa các dòng dưới đây và nhập lại.</span></Notice>
        <div className="max-h-72 overflow-auto"><DataTable data={result.errors.map((item, index) => ({ ...item, key: String(index) }))} getRowKey={item => item.key} columns={[
          { accessorKey: 'sheet', header: 'Sheet' }, { accessorKey: 'row', header: 'Dòng' }, { accessorKey: 'column', header: 'Cột' }, { accessorKey: 'message', header: 'Lỗi cần sửa' },
        ]} /></div>
      </> : <Notice tone="info">Đã thêm {result.universitiesCreated} trường, {result.majorsCreated} ngành; bỏ qua {result.skipped} dòng đã tồn tại.</Notice>)}
    </div>
  </ConsoleDialog>
}
