import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import SubjectRail from '../crud/subject-rail'
import Panel from '../../console/panel'
import SelectField from '../../console/select-field'
import Status from '../../console/status'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { CheckCircle2, Pencil, Plus, Repeat2, Trash2 } from '../../console/icons'
import {
  ConsoleTabs,
  ConsoleTabsContent,
  ConsoleTabsList,
  ConsoleTabsTrigger,
} from '../../console/tabs'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { can } from '../../../lib/permissions'
import type { UserRole } from '../../../services/userService'
import { getCategories, type Category } from '../../../services/categoryService'
import {
  activateVersion,
  deleteDraftVersion,
  getActiveCategories,
  getActiveContent,
  getVersionContent,
  getVersions,
  reportOf,
  validateVersion,
  type MasterDataIssue,
  type MasterDataReport,
  type MasterDataContent,
  type MasterDataVersion,
} from '../../../services/masterDataService'
import { crudError } from '../crud/crud-errors'
import { formatDateTime } from '../crud/crud-format'
import {
  contentSummary,
  TABLE_TABS,
  VERSION_STATUS_LABELS,
  VERSION_STATUS_TONES,
  type MasterDataTab,
} from './master-data-labels'
import MasterDataTable, { type Selection } from './master-data-tables'
import MasterDataDetail from './master-data-detail'
import MasterDataImportDialog from './master-data-import-dialog'
import MasterDataDiffDialog from './master-data-diff-dialog'
import MasterDataStructure from './master-data-structure'
import MasterDataStructureSkeleton from './master-data-structure-skeleton'
import MasterDataEditorDialog, { type EditTarget } from './master-data-editor-dialog'
import MasterDataDeleteDialog, { type DeleteTarget } from './master-data-delete-dialog'
import MasterDataCloneDialog from './master-data-clone-dialog'
import MasterDataPatternBundleDialog from './master-data-pattern-bundle-dialog'
import { codePrefix } from './master-data-rules'
import { deleteAction, editAction, type ResolvedDraftAction } from './draft-action'
import { useDraftAction } from './use-draft-action'
import { importSubjects, labelSetSubject } from './import-subjects'
import SubSubjectTabs from './sub-subject-tabs'
import ReportTable from '../../console/report-table'

interface SubjectOption {
  id: string
  label: string
  /** Set on a sub-subject: the rail indents it under this subject. */
  parentId?: string
}

const STATUS_ORDER = { ACTIVE: 0, DRAFT: 1, RETIRED: 2 } as const

/** Shorter strip labels only; the tables and validation reports keep the full names. */
const TAB_LABELS: Partial<Record<MasterDataTab, string>> = {
  errorCodes: 'Lỗi sai',
  history: 'Lịch sử',
}

/** The version a subject opens on: the active one, else the newest import. */
function defaultVersion(versions: MasterDataVersion[]): MasterDataVersion | undefined {
  return versions.find((v) => v.status === 'ACTIVE') ?? versions[0]
}

/**
 * The subjects a workbook belongs to, in menu order: every subject, a sub-subject right after its
 * parent. A parent keeps its own row because it can carry its own label set ("Tiếng Việt").
 */
function subjectTree(categories: Category[]): SubjectOption[] {
  const active = categories.filter((c) => c.active)
  const byOrder = (a: Category, b: Category) =>
    a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi')
  const ids = new Set(active.map((c) => c.id))
  const roots = active.filter((c) => !c.parentId || !ids.has(c.parentId)).sort(byOrder)
  return roots.flatMap((root) => [
    { id: root.id, label: root.name },
    ...active
      .filter((c) => c.parentId === root.id)
      .sort(byOrder)
      .map((c) => ({ id: c.id, label: c.name, parentId: root.id })),
  ])
}

// Only a row of a sheet this screen shows can be clicked through to it.
const selectableRow = (item: MasterDataIssue) => TABLE_TABS.some((tab) => tab.sheet === item.sheetName)

const invalidReport = (report: MasterDataReport) => !report.valid || report.errors.length > 0

/** The draft's check result, as a badge in the version bar beside the draft's own status. */
function ValidationStatus({
  status,
  report,
  errorMessage,
  expanded,
  onRetry,
  onToggle,
}: {
  status: string
  report: MasterDataReport | null
  errorMessage: string
  expanded: boolean
  onRetry: () => void
  onToggle: () => void
}) {
  if (status === 'loading' && !report) {
    return (
      <span
        role="status"
        aria-label="Đang kiểm tra bản nháp"
        className="h-6 w-24 animate-pulse rounded-full bg-background-gray-secondary"
      />
    )
  }
  if (!report) {
    return (
      <span className="flex items-center gap-2 text-sm text-danger">
        {errorMessage || 'Không thể kiểm tra bản nháp.'}
        <Button appearance="outline" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      </span>
    )
  }
  if (invalidReport(report)) {
    return (
      <Status tone="danger">
        {report.errors.length} lỗi{report.warnings.length ? ` · ${report.warnings.length} cảnh báo` : ''}
      </Status>
    )
  }
  if (!report.warnings.length) return <Status tone="success">Hợp lệ</Status>
  return (
    <button type="button" aria-expanded={expanded} onClick={onToggle} title={expanded ? 'Ẩn cảnh báo' : 'Xem cảnh báo'}>
      <Status tone="warning">
        Hợp lệ · {report.warnings.length} cảnh báo
      </Status>
    </button>
  )
}

/** What the check found: every error while the draft cannot be activated, else the warnings when opened. */
function ValidationReport({
  report,
  expanded,
  onSelect,
}: {
  report: MasterDataReport | null
  expanded: boolean
  onSelect: (item: MasterDataIssue) => void
}) {
  if (!report) return null
  if (invalidReport(report)) {
    return (
      <ReportTable
        items={report.errors}
        warnings={report.warnings}
        tone="danger"
        onSelect={onSelect}
        selectable={selectableRow}
      />
    )
  }
  if (!expanded || !report.warnings.length) return null
  return <ReportTable items={report.warnings} tone="warning" onSelect={onSelect} selectable={selectableRow} />
}

/**
 * Master data per subject: domains, question patterns, skills, micro-skills, mappings and error codes.
 * Staff import a workbook as a draft, compare it and activate it; teachers read the active version.
 */
export default function MasterDataManagement({
  title,
  reader,
  role,
  onBack,
}: {
  title: string
  reader: boolean
  role: UserRole
  /** Returns to the question bank, the page this one is opened from. */
  onBack?: () => void
}) {
  const canActivate = can(role, 'TAXONOMY_ACTIVATE')
  const categories = useScheduleResource<SubjectOption[]>(
    reader ? 'md-subjects-active' : 'md-subjects',
    async () =>
      reader
        ? (await getActiveCategories()).map((c) => ({
            id: c.categoryId,
            label: `${c.categoryName} · v${c.version}`,
          }))
        : subjectTree(await getCategories())
  )
  const [pickedCategory, setPickedCategory] = useState<string | null>(() =>
    new URLSearchParams(window.location.search).get('categoryId')
  )
  const categoryId = pickedCategory ?? categories.data?.[0]?.id ?? null
  // A label set lives on a subject with none under it. A subject over a single one manages that one's set here,
  // versions and edits included. A subject over several manages the set of the one picked in its tabs, and shows
  // the sets in use of all of them, read only, until one is picked.
  const childSubjects = (categories.data ?? []).filter((c) => c.parentId && c.parentId === categoryId)
  const severalSubSubjects = !reader && childSubjects.length > 1
  const [pickedChild, setPickedChild] = useState<string | null>(null)
  const chosenChild =
    severalSubSubjects && childSubjects.some((c) => c.id === pickedChild) ? pickedChild : null
  const combined = severalSubSubjects && !chosenChild
  const viewOnly = reader || combined
  /**
   * The subject whose label set is on screen; the rail and the address keep the one picked. None until the
   * subjects arrive, so a parent picked in the address is never read as if it held a set itself.
   */
  const ownerId = !categories.data
    ? null
    : viewOnly
      ? categoryId
      : (chosenChild ?? labelSetSubject(categories.data, categoryId))
  const subjectGroups = useMemo(() => {
    const toCategory = (c: SubjectOption) => ({ id: c.id, name: c.label, active: true }) as Category
    const all = categories.data ?? []
    return all
      .filter((c) => !c.parentId)
      .map((root) => ({
        root: toCategory(root),
        children: all.filter((c) => c.parentId === root.id).map(toCategory),
      }))
  }, [categories.data])

  const versions = useScheduleResource(
    !viewOnly && ownerId ? `md-versions:${ownerId}` : null,
    () => getVersions(ownerId!)
  )
  const [pickedVersion, setPickedVersion] = useState<string | null>(null)
  /** The draft whose check warnings are opened under the version bar. */
  const [warningsOpenFor, setWarningsOpenFor] = useState<string | null>(null)
  const versionList = useMemo(
    () =>
      [...(versions.data ?? [])].sort(
        (a, b) =>
          (b.importedAt ?? '').localeCompare(a.importedAt ?? '') ||
          STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
      ),
    [versions.data]
  )
  const version = versionList.find((v) => v.id === pickedVersion) ?? defaultVersion(versionList)

  const isDraft = version?.status === 'DRAFT'
  const validationKey = !reader && isDraft && version ? `md-validation:${version.id}` : null
  const validation = useScheduleResource(validationKey, () => validateVersion(version!.id))
  const [raceReport, setRaceReport] = useState<{
    versionId: string
    report: MasterDataReport
  } | null>(null)
  const report =
    raceReport && raceReport.versionId === version?.id ? raceReport.report : validation.data
  const activationBlocked =
    validation.status !== 'ready' || !report || !report.valid || report.errors.length > 0
  const activationTitle =
    validation.status === 'loading'
      ? 'Đang kiểm tra bản nháp'
      : !report
        ? 'Chưa kiểm tra được bản nháp'
        : report.errors.length > 0
          ? 'Còn lỗi, sửa trước khi kích hoạt'
          : undefined
  function recheckValidation() {
    setRaceReport(null)
    validation.reload()
  }

  const contentKey = viewOnly
    ? ownerId
      ? `md-active:${ownerId}`
      : null
    : version
      ? `md-content:${version.id}`
      : null
  const content = useScheduleResource(contentKey, () =>
    viewOnly ? getActiveContent(ownerId!) : getVersionContent(version!.id)
  )
  // A reload after an edit keeps the old rows on screen until the new ones arrive, so the diagram,
  // the open table and its search stay where they were.
  const [kept, setKept] = useState<{ key: string; data: MasterDataContent } | null>(null)
  if (content.data && contentKey && (kept?.key !== contentKey || kept.data !== content.data)) {
    setKept({ key: contentKey, data: content.data })
  }
  const shownContent = content.data ?? (kept && kept.key === contentKey ? kept.data : null)
  const contentStatus = shownContent ? 'ready' : content.status

  const [tab, setTab] = useState<MasterDataTab>('structure')
  const [stack, setStack] = useState<Selection[]>(() => {
    const params = new URLSearchParams(window.location.search)
    const kind = params.get('kind')
    const code = params.get('code')
    return code &&
      (kind === 'domains' || kind === 'patterns' || kind === 'skills' || kind === 'microSkills')
      ? [{ kind, code }]
      : []
  })
  const [importing, setImporting] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [confirm, setConfirm] = useState<'activate' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<EditTarget | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const [cloning, setCloning] = useState(false)
  const [addingPattern, setAddingPattern] = useState(false)
  // The detail pop-up steps aside while a form opened from it is up, and comes back after.
  const [parked, setParked] = useState<Selection[] | null>(null)

  function unpark(without?: Selection) {
    if (parked)
      setStack(
        without
          ? parked.filter((s) => !(s.kind === without.kind && s.code === without.code))
          : parked
      )
    setParked(null)
  }

  /** Another label set on screen starts with its own default version, no pop-up and no message. */
  function resetView() {
    setRaceReport(null)
    setPickedVersion(null)
    setStack([])
    setError('')
    setNotice('')
    draftAction.cancel()
  }

  function chooseCategory(id: string) {
    resetView()
    setPickedCategory(id)
    setPickedChild(null)
  }

  function chooseChild(id: string | null) {
    resetView()
    setPickedChild(id)
  }

  function chooseVersion(id: string) {
    setRaceReport(null)
    setPickedVersion(id)
    setStack([])
    setError('')
    setNotice('')
  }

  async function runConfirmed() {
    if (!version || !confirm || (confirm === 'activate' && (!canActivate || activationBlocked)))
      return
    setBusy(true)
    setError('')
    try {
      if (confirm === 'activate') {
        await activateVersion(version.id)
        setNotice(
          `Đã kích hoạt phiên bản ${version.version}. Bài học và câu hỏi gắn nhãn theo phiên bản này.`
        )
        setPickedVersion(version.id)
      } else {
        await deleteDraftVersion(version.id)
        setNotice(`Đã xóa bản nháp ${version.version}.`)
        setPickedVersion(null)
      }
      setConfirm(null)
      setComparing(false)
      versions.reload()
    } catch (err) {
      const rejected = confirm === 'activate' ? reportOf(err) : null
      if (rejected) {
        setRaceReport({ versionId: version.id, report: rejected })
        setComparing(false)
      } else setError(crudError(err))
      setConfirm(null)
    } finally {
      setBusy(false)
    }
  }

  function openOnDraft(action: ResolvedDraftAction) {
    if (action.type === 'edit') setEditing(action.target)
    else if (action.type === 'delete') setDeleting(action.target)
    else if (action.type === 'addPattern') setAddingPattern(true)
    else {
      setParked(null)
      setNotice(action.message)
    }
  }
  // Only a draft changes. A change asked for on the version in use waits while that version is
  // copied into a draft, then opens on the draft's copy of the record.
  const draftAction = useDraftAction({
    version,
    content: !viewOnly && isDraft ? content.data : null,
    onReady: openOnDraft,
  })
  const activeEditable = !viewOnly && version?.status === 'ACTIVE'
  // onDelete says whether anything opened or was queued, so the detail pop-up steps aside only then.
  const actions:
    | { onEdit: (target: EditTarget) => void; onDelete: (target: DeleteTarget) => boolean }
    | undefined =
    !reader && isDraft
      ? {
          onEdit: setEditing,
          onDelete: (target) => {
            setDeleting(target)
            return true
          },
        }
      : activeEditable && shownContent
        ? {
            onEdit: (target) => draftAction.queue(editAction(target)),
            onDelete: (target) => {
              const action = deleteAction(target, shownContent)
              if (action) draftAction.queue(action)
              return !!action
            },
          }
        : undefined
  const park = () => {
    setParked(stack)
    setStack([])
  }
  const sheetActions = actions && {
    onEdit: (target: EditTarget) => {
      park()
      actions.onEdit(target)
    },
    onDelete: (target: DeleteTarget) => {
      if (actions.onDelete(target)) park()
    },
  }
  const hasData = viewOnly ? !!ownerId : versionList.length > 0
  const versionsLoading = !viewOnly && versions.status !== 'ready'
  // A subject with no version starts its first draft with the first pattern; one with versions
  // adds to its draft, and copies the active version into a draft only when a person asks.
  const canAddPattern =
    !viewOnly &&
    !!ownerId &&
    (isDraft || activeEditable || (!versionsLoading && versionList.length === 0))
  const addPattern = () =>
    activeEditable ? draftAction.queue({ type: 'addPattern' }) : setAddingPattern(true)
  const importChoice = importSubjects(categories.data ?? [], chosenChild ?? categoryId)

  const historyColumns = useMemo<ColumnDef<MasterDataVersion>[]>(
    () => [
      {
        id: 'version',
        header: 'Phiên bản',
        accessorKey: 'version',
        cell: ({ row }) => (
          <span className="font-medium text-text-primary">{row.original.version}</span>
        ),
      },
      {
        id: 'status',
        header: 'Trạng thái',
        accessorKey: 'status',
        cell: ({ row }) => (
          <Status tone={VERSION_STATUS_TONES[row.original.status]}>
            {VERSION_STATUS_LABELS[row.original.status]}
          </Status>
        ),
      },
      {
        id: 'file',
        header: 'File',
        accessorFn: (r) => r.sourceFilename ?? '',
        cell: ({ getValue }) => (
          <span className="text-text-secondary">{String(getValue() || '—')}</span>
        ),
      },
      {
        id: 'imported',
        header: 'Nhập lúc',
        accessorFn: (r) => r.importedAt ?? '',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-text-secondary">
            {row.original.importedAt ? formatDateTime(row.original.importedAt) : '—'}
          </span>
        ),
      },
      {
        id: 'activated',
        header: 'Kích hoạt lúc',
        accessorFn: (r) => r.activatedAt ?? '',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-text-secondary">
            {row.original.activatedAt ? formatDateTime(row.original.activatedAt) : '—'}
          </span>
        ),
      },
    ],
    []
  )

  return (
    <>
      <PageHeading
        title={title}
        readOnly={reader}
        onBack={onBack}
        backLabel="Về ngân hàng câu hỏi"
        action={
          !reader && (
            <div className="flex flex-wrap gap-2">
              {canAddPattern && (
                <Button onClick={addPattern}>
                  <Plus size={16} />
                  Thêm dạng câu
                </Button>
              )}
              <Button
                appearance={canAddPattern ? 'outline' : 'fill'}
                onClick={() => setImporting(true)}
                disabled={categories.status !== 'ready'}
              >
                Nhập file Excel
              </Button>
            </div>
          )
        }
      />

      <ScheduleResourceState
        status={categories.status}
        errorMessage={categories.errorMessage}
        onRetry={categories.reload}
        empty={!categories.data?.length}
        emptyMessage={reader ? 'Chưa môn nào có khung đề thi đang dùng.' : 'Chưa có môn học.'}
        skeleton="detail"
      >
        <div className="flex flex-col gap-2 md:hidden">
          <SelectField
            ariaLabel="Môn học"
            value={categoryId ?? undefined}
            onChange={chooseCategory}
            options={(categories.data ?? []).map((c) => ({ id: c.id, label: c.label }))}
          />
        </div>
        <div className="grid items-start gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
          <SubjectRail
            className="hidden md:flex"
            status={categories.status}
            errorMessage={categories.errorMessage}
            onRetry={categories.reload}
            groups={subjectGroups}
            countsLoading={false}
            selectedId={categoryId ?? ''}
            onSelect={chooseCategory}
            withCounts={false}
          />
          <div className="flex min-w-0 flex-col gap-4">
            {severalSubSubjects && (
              <SubSubjectTabs subjects={childSubjects} value={chosenChild} onChange={chooseChild} />
            )}
            {(hasData || versionsLoading) && (
              <Panel>
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-end gap-3">
                    {!reader && versionList.length > 0 && (
                      <div className="w-full sm:w-64">
                        <SelectField
                          ariaLabel="Phiên bản"
                          value={version?.id}
                          onChange={chooseVersion}
                          options={versionList.map((v) => ({
                            id: v.id,
                            label: `v${v.version} · ${VERSION_STATUS_LABELS[v.status]}`,
                          }))}
                        />
                      </div>
                    )}
                    {version && !reader && (
                      <Status tone={VERSION_STATUS_TONES[version.status]}>
                        {VERSION_STATUS_LABELS[version.status]}
                      </Status>
                    )}
                    {isDraft && !reader && version && (
                      <ValidationStatus
                        status={validation.status}
                        report={report}
                        errorMessage={validation.errorMessage}
                        expanded={warningsOpenFor === version.id}
                        onRetry={recheckValidation}
                        onToggle={() =>
                          setWarningsOpenFor((open) => (open === version.id ? null : version.id))
                        }
                      />
                    )}
                    {version && !reader && !isDraft && (
                      <Button
                        appearance="outline"
                        size="sm"
                        className="sm:ml-auto"
                        onClick={() => setCloning(true)}
                      >
                        <Pencil size={14} />
                        Tạo bản nháp để chỉnh sửa
                      </Button>
                    )}
                    {isDraft && !reader && (
                      <div className="flex flex-wrap gap-2 sm:ml-auto">
                        <Button appearance="outline" size="sm" onClick={recheckValidation}>
                          Kiểm tra lại
                        </Button>
                        <Button appearance="outline" size="sm" onClick={() => setComparing(true)}>
                          <Repeat2 size={14} />
                          So sánh
                        </Button>
                        {canActivate && (
                          <span title={activationTitle}>
                            <Button
                              size="sm"
                              disabled={activationBlocked || busy}
                              onClick={() => setConfirm('activate')}
                            >
                              <CheckCircle2 size={14} />
                              Kích hoạt
                            </Button>
                          </span>
                        )}
                        <Button
                          variant="danger"
                          appearance="outline"
                          size="sm"
                          onClick={() => setConfirm('delete')}
                        >
                          <Trash2 size={14} />
                          Xóa nháp
                        </Button>
                      </div>
                    )}
                  </div>
                  {shownContent && (
                    <p className="text-sm text-text-secondary">
                      {contentSummary(shownContent)}
                    </p>
                  )}
                  {combined && (
                    <p className="text-sm text-text-secondary">
                      Chọn một môn để xem phiên bản và chỉnh sửa.
                    </p>
                  )}
                  {isDraft && !reader && version && (
                    <ValidationReport
                      report={report}
                      expanded={warningsOpenFor === version.id}
                      onSelect={(item) => {
                        const selected = TABLE_TABS.find((entry) => entry.sheet === item.sheetName)
                        if (selected) setTab(selected.id)
                      }}
                    />
                  )}
                </div>
              </Panel>
            )}

            {notice && <Notice tone="info">{notice}</Notice>}
            {error && (
              <Notice tone="danger">
                <span role="alert">{error}</span>
              </Notice>
            )}

            {versionsLoading ? (
              <ScheduleResourceState
                status={versions.status}
                errorMessage={versions.errorMessage}
                onRetry={versions.reload}
                skeleton="table"
              >
                {null}
              </ScheduleResourceState>
            ) : !hasData ? (
              <div className="rounded-xl border border-dashed border-card-border px-5 py-10 text-center">
                <p className="text-sm font-medium text-text-primary">Môn này chưa có khung đề thi</p>
                <p className="mt-1 text-sm text-text-tertiary">
                  Thêm dạng câu đầu tiên để tạo bản nháp, hoặc nhập file Excel của môn.
                </p>
                {canAddPattern && (
                  <div className="mt-4 flex justify-center">
                    <Button onClick={() => setAddingPattern(true)}>
                      <Plus size={16} />
                      Thêm dạng câu
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <ConsoleTabs value={tab} onValueChange={(value) => setTab(value as MasterDataTab)}>
                <ConsoleTabsList
                  aria-label="Bảng khung đề thi"
                  className="max-sm:flex-wrap max-sm:overflow-visible"
                >
                  <ConsoleTabsTrigger value="structure" className="px-3">
                    Cấu trúc
                  </ConsoleTabsTrigger>
                  {TABLE_TABS.map((t) => (
                    <ConsoleTabsTrigger key={t.id} value={t.id} className="px-3">
                      {TAB_LABELS[t.id] ?? t.label}
                    </ConsoleTabsTrigger>
                  ))}
                  {!viewOnly && (
                    <ConsoleTabsTrigger value="history" className="px-3">
                      {TAB_LABELS.history}
                    </ConsoleTabsTrigger>
                  )}
                </ConsoleTabsList>
                <ConsoleTabsContent value="structure">
                  {contentStatus === 'loading' ? (
                    <MasterDataStructureSkeleton />
                  ) : (
                    <ScheduleResourceState
                      status={contentStatus}
                      errorMessage={content.errorMessage}
                      onRetry={content.reload}
                    >
                      {shownContent && tab === 'structure' && (
                        <MasterDataStructure
                          key={contentKey}
                          content={shownContent}
                          selected={stack[stack.length - 1] ?? null}
                          onOpen={(selection) => setStack([selection])}
                        />
                      )}
                    </ScheduleResourceState>
                  )}
                </ConsoleTabsContent>
                {TABLE_TABS.map((t) => (
                  <ConsoleTabsContent key={t.id} value={t.id}>
                    <ScheduleResourceState
                      status={contentStatus}
                      errorMessage={content.errorMessage}
                      onRetry={content.reload}
                      skeleton="table"
                    >
                      {shownContent && tab === t.id && (
                        <MasterDataTable
                          key={contentKey}
                          tab={t.id}
                          content={shownContent}
                          onOpen={(selection) => setStack([selection])}
                          actions={actions}
                        />
                      )}
                    </ScheduleResourceState>
                  </ConsoleTabsContent>
                ))}
                {!viewOnly && (
                  <ConsoleTabsContent value="history">
                    <DataTable
                      data={versionList}
                      columns={historyColumns}
                      getRowKey={(row) => row.id}
                      onRowClick={(row) => {
                        chooseVersion(row.id)
                        setTab('structure')
                      }}
                    />
                  </ConsoleTabsContent>
                )}
              </ConsoleTabs>
            )}
          </div>
        </div>
      </ScheduleResourceState>

      {shownContent && (
        <MasterDataDetail
          selection={stack[stack.length - 1] ?? null}
          content={shownContent}
          onOpen={(selection) => setStack((current) => [...current, selection])}
          onBack={stack.length > 1 ? () => setStack((current) => current.slice(0, -1)) : undefined}
          onClose={() => setStack([])}
          actions={sheetActions}
        />
      )}

      {editing && version && shownContent && (
        <MasterDataEditorDialog
          target={editing}
          versionId={version.id}
          prefix={codePrefix(version, shownContent)}
          content={shownContent}
          onClose={() => {
            setEditing(null)
            unpark()
          }}
          onSaved={(outcome) => {
            setEditing(null)
            unpark()
            setNotice(outcome.notice ?? '')
            setError(outcome.warning ?? '')
            content.reload()
            recheckValidation()
          }}
        />
      )}

      {deleting && version && shownContent && (
        <MasterDataDeleteDialog
          target={deleting}
          versionId={version.id}
          content={shownContent}
          onClose={() => {
            setDeleting(null)
            unpark()
          }}
          onDeleted={(message) => {
            // The sheet does not come back to a record that is gone.
            const gone =
              deleting.kind === 'mappings'
                ? undefined
                : { kind: deleting.kind, code: deleting.code }
            setStack((current) =>
              gone
                ? current.filter((s) => !(s.kind === gone.kind && s.code === gone.code))
                : current
            )
            unpark(gone)
            setDeleting(null)
            setNotice(message)
            setError('')
            content.reload()
            recheckValidation()
          }}
        />
      )}

      {(cloning || draftAction.asking) && version && (
        <MasterDataCloneDialog
          version={version}
          versions={versionList}
          onClose={() => {
            setCloning(false)
            if (draftAction.asking) {
              draftAction.cancel()
              unpark()
            }
          }}
          onOpenDraft={(id) => {
            setCloning(false)
            chooseVersion(id)
            draftAction.target(id)
          }}
          onCloned={(draft) => {
            setCloning(false)
            chooseVersion(draft.id)
            draftAction.target(draft.id)
            setNotice(`Đã tạo bản nháp v${draft.version}. Sửa xong thì so sánh và kích hoạt.`)
            versions.reload()
          }}
        />
      )}

      {addingPattern && ownerId && (
        <MasterDataPatternBundleDialog
          target={
            isDraft && version
              ? { versionId: version.id }
              : {
                  categoryId: ownerId,
                  categoryName: categories.data?.find((c) => c.id === ownerId)?.label ?? '',
                }
          }
          content={isDraft ? shownContent : null}
          onClose={() => setAddingPattern(false)}
          onSaved={(result) => {
            setAddingPattern(false)
            setPickedVersion(result.versionId)
            setTab('structure')
            setStack([])
            setError('')
            setNotice(
              result.draftCreated
                ? `Đã thêm dạng câu ${result.patternCode} và tạo bản nháp v${result.version}. Thêm các dạng câu khác, rồi so sánh và kích hoạt.`
                : `Đã thêm dạng câu ${result.patternCode}.`
            )
            versions.reload()
            content.reload()
            recheckValidation()
          }}
        />
      )}

      {importing && (
        <MasterDataImportDialog
          categories={importChoice.subjects}
          initialCategoryId={importChoice.initialId}
          onClose={() => setImporting(false)}
          onImported={(importedCategory, result) => {
            setImporting(false)
            // The subject on screen stays when the file went into the set it shows, or into one of its several
            // sub-subjects, whose tab opens.
            if (severalSubSubjects && childSubjects.some((c) => c.id === importedCategory))
              setPickedChild(importedCategory)
            else if (importedCategory !== ownerId) setPickedCategory(importedCategory)
            setPickedVersion(result.versionId)
            setTab('structure')
            setStack([])
            setNotice(
              `Đã nhập phiên bản ${result.version} thành bản nháp. Kiểm tra rồi kích hoạt khi sẵn sàng.`
            )
            if (importedCategory === ownerId) versions.reload()
          }}
        />
      )}

      {comparing && version && (
        <MasterDataDiffDialog
          version={version}
          canActivate={canActivate && isDraft && !activationBlocked}
          onActivate={() => setConfirm('activate')}
          onClose={() => setComparing(false)}
        />
      )}

      {confirm && version && (confirm !== 'activate' || canActivate) && (
        <ConfirmDialog
          title={
            confirm === 'activate'
              ? `Kích hoạt phiên bản ${version.version}?`
              : `Xóa bản nháp ${version.version}?`
          }
          description={
            confirm === 'activate'
              ? `Phiên bản đang dùng của ${version.categoryName} sẽ chuyển sang "Đã ngưng". Bài học và câu hỏi mới sẽ gắn nhãn theo phiên bản này. Nên xem "So sánh" trước.${report?.warnings.length ? ` Bản nháp còn ${report.warnings.length} cảnh báo.` : ''}`
              : 'Bản nháp và toàn bộ dữ liệu đã nhập của nó sẽ bị xóa. Không thể hoàn tác.'
          }
          cancelLabel="Hủy"
          confirmLabel={confirm === 'activate' ? 'Kích hoạt' : 'Xóa nháp'}
          busyLabel={confirm === 'activate' ? 'Đang kích hoạt...' : 'Đang xóa...'}
          variant={confirm === 'delete' ? 'danger' : 'primary'}
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void runConfirmed()}
        />
      )}
    </>
  )
}
