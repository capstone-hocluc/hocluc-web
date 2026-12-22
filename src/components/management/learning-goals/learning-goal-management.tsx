import { useEffect, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import PageHeading from '../../console/page-heading'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import ConfirmDialog from '../../console/confirm-dialog'
import SelectField from '../../console/select-field'
import SearchSelectField from '../../console/search-select-field'
import { FilterToolbar, SearchInput, FilterGroup } from '../../console/filter-toolbar'
import { ConsoleTabs, ConsoleTabsList, ConsoleTabsTrigger } from '../../console/tabs'
import { IconAction, RowActions } from '../../console/icon-action'
import Status from '../../console/status'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { Pencil, Plus, Trash2, Upload } from '../../console/icons'
import { Pagination } from '../../tailgrids/core/pagination'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getErrorMessage } from '../../../lib/errors'
import { EMPTY } from '../crud/crud-format'
import { downloadGoalTemplate, getAdminGoals, removeGoal, type GoalKind, type GoalEntry } from '../../../services/learningGoalService'
import GoalEditor from './goal-editor'
import GoalImportDialog from './goal-import-dialog'

export default function LearningGoalManagement() {
  const [kind, setKind] = useState<GoalKind>('universities')
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [active, setActive] = useState('')
  const [universityId, setUniversityId] = useState('')
  const [page, setPage] = useState(0)
  const [editor, setEditor] = useState<{ entry: GoalEntry | null } | null>(null)
  const [deleting, setDeleting] = useState<GoalEntry | null>(null)
  const [importing, setImporting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => { const timer = window.setTimeout(() => { setTerm(search.trim()); setPage(0) }, 250); return () => window.clearTimeout(timer) }, [search])
  const resource = useScheduleResource(`goals:${kind}:${term}:${active}:${universityId}:${page}`, () => getAdminGoals(kind, { search: term, active, universityId: kind === 'majors' ? universityId : undefined, page, size: 20 }))
  const noun = kind === 'universities' ? 'trường' : 'ngành'
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch (reason) { setError(getErrorMessage(reason)) } finally { setBusy(false) }
  }
  const columns: ColumnDef<GoalEntry>[] = [
    { accessorKey: 'code', header: `Mã ${noun}`, meta: { className: 'w-36' } },
    { accessorKey: 'name', header: `Tên ${noun}` },
    ...(kind === 'majors' ? [
      { accessorKey: 'universityName', header: 'Trường đại học' },
      { id: 'referenceScore', header: 'Điểm chuẩn tham khảo', meta: { className: 'w-44 tabular-nums' }, cell: ({ row }) => row.original.referenceScore == null ? EMPTY : `${row.original.referenceScore}/1200` },
    ] : []),
    { id: 'active', header: 'Trạng thái', cell: ({ row }) => <Status tone={row.original.active ? 'success' : 'neutral'}>{row.original.active ? 'Đang hiển thị' : 'Đã ẩn'}</Status> },
    { id: 'actions', header: '', meta: { className: 'w-24' }, cell: ({ row }) => <RowActions>
      <IconAction icon={Pencil} label={`Sửa ${row.original.name}`} disabled={busy} onClick={() => setEditor({ entry: row.original })} />
      <IconAction icon={Trash2} label={`Xóa ${row.original.name}`} disabled={busy || !row.original.active} variant="danger" onClick={() => setDeleting(row.original)} />
    </RowActions> },
  ]
  return <section className="space-y-5">
    <PageHeading title="Trường và ngành mục tiêu" action={<div className="flex flex-wrap gap-2">
      <Button appearance="outline" disabled={busy} onClick={() => void run(downloadGoalTemplate)}>Tải file mẫu</Button>
      <Button appearance="outline" disabled={busy} onClick={() => setImporting(true)}><Upload size={16} />Nhập Excel</Button>
      <Button disabled={busy} onClick={() => setEditor({ entry: null })}><Plus size={16} />Thêm {noun}</Button>
    </div>} />
    {error && <Notice tone="danger"><span role="alert">{error}</span></Notice>}
    {notice && <Notice tone="info"><span role="status">{notice}</span></Notice>}
    <ConsoleTabs value={kind} onValueChange={value => { setKind(value as GoalKind); setSearch(''); setTerm(''); setPage(0); setNotice('') }}>
      <ConsoleTabsList aria-label="Danh mục mục tiêu"><ConsoleTabsTrigger value="universities">Trường đại học</ConsoleTabsTrigger><ConsoleTabsTrigger value="majors">Ngành học</ConsoleTabsTrigger></ConsoleTabsList>
    </ConsoleTabs>
    <div className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      <FilterToolbar>
        <SearchInput value={search} onChange={setSearch} placeholder={`Tìm mã hoặc tên ${noun}…`} />
        <FilterGroup>
          {kind === 'majors' && <SearchSelectField className="w-72" ariaLabel="Lọc ngành theo trường" value={universityId} onChange={value => { setUniversityId(value); setPage(0) }} placeholder="Tất cả trường"
            loadPage={async (query, nextPage) => { const result = await getAdminGoals('universities', { search: query, page: nextPage, size: 20 }); return { options: [{ id: '', label: 'Tất cả trường' }, ...result.content.map(item => ({ id: item.id, label: `${item.code} · ${item.name}` }))], last: result.last } }} />}
          <SelectField className="w-44" ariaLabel="Trạng thái danh mục" value={active || 'all'} onChange={value => { setActive(value === 'all' ? '' : value); setPage(0) }} options={[{ id: 'all', label: 'Tất cả trạng thái' }, { id: 'true', label: 'Đang hiển thị' }, { id: 'false', label: 'Đã ẩn' }]} />
        </FilterGroup>
      </FilterToolbar>
      <ScheduleResourceState status={resource.status} errorMessage={resource.errorMessage} onRetry={resource.reload} skeleton="table">
        <DataTable columns={columns} data={resource.data?.content ?? []} getRowKey={item => item.id} emptyMessage={`Không tìm thấy ${noun} phù hợp.`} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-card-border p-4">
          <span className="text-sm text-text-tertiary">{resource.data?.totalElements ?? 0} {noun} · ĐGNL ĐHQG-HCM</span>
          {(resource.data?.totalPages ?? 0) > 1 && <Pagination currentPage={page + 1} totalPages={resource.data?.totalPages ?? 1} onPageChange={value => setPage(value - 1)} sideLayout="icon" />}
        </div>
      </ScheduleResourceState>
    </div>
    {editor && <GoalEditor kind={kind} entry={editor.entry} universityId={universityId} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); setNotice(`Đã lưu ${noun}.`); resource.reload() }} />}
    {importing && <GoalImportDialog onClose={() => setImporting(false)} onImported={resource.reload} />}
    {deleting && <ConfirmDialog title={`Xóa ${noun}?`} description={`“${deleting.name}” sẽ được ẩn khỏi lựa chọn mới. Mục tiêu học tập đã lưu của học viên vẫn được giữ.`}
      cancelLabel="Hủy" confirmLabel="Xóa" busy={busy} variant="danger" onCancel={() => setDeleting(null)} onConfirm={() => void run(async () => { await removeGoal(kind, deleting.id); setDeleting(null); setNotice(`Đã ẩn ${noun}.`); resource.reload() })} />}
  </section>
}
