import { useMemo, useState, type ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import Card from '../../console/card'
import ConfirmDialog from '../../console/confirm-dialog'
import DataTable from '../../console/data-table'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import Status from '../../console/status'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { Pencil, Plus, Trash2 } from '../../console/icons'
import { IconAction, RowActions } from '../../console/icon-action'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { deleteCourseLabel, getCourseLabels, type CourseLabel } from '../../../services/courseLabelService'
import { crudError } from './crud-errors'
import CourseLabelEditorDialog from './course-label-editor-dialog'
import { COURSE_TYPE_LABELS } from './course-labels'

/** The labels an administrator groups courses by. A label in use is hidden, not deleted. */
export default function CourseLabelManagement({
  readOnly = false,
  title,
  navigation,
}: {
  readOnly?: boolean
  title: string
  navigation?: ReactNode
}) {
  const resource = useScheduleResource('course-labels', getCourseLabels)
  const [editing, setEditing] = useState<{ label: CourseLabel | null } | null>(null)
  const [deleting, setDeleting] = useState<CourseLabel | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function confirmDelete() {
    if (!deleting || busy) return
    setBusy(true)
    setError('')
    try {
      await deleteCourseLabel(deleting.id)
      setNotice(`Đã xóa loại khóa “${deleting.name}”.`)
      setDeleting(null)
      resource.reload()
    } catch (err) {
      setError(crudError(err))
    } finally {
      setBusy(false)
    }
  }

  const columns = useMemo<ColumnDef<CourseLabel>[]>(
    () => [
      {
        id: 'name',
        header: 'Loại khóa',
        enableSorting: false,
        cell: ({ row }) => <span className="font-medium text-text-primary">{row.original.name}</span>,
      },
      {
        id: 'way',
        header: 'Cách bán',
        enableSorting: false,
        meta: { className: 'w-48' },
        cell: ({ row }) => COURSE_TYPE_LABELS[row.original.courseType] ?? 'Chưa đặt',
      },
      {
        id: 'courses',
        header: 'Số khóa',
        enableSorting: false,
        meta: { className: 'w-28' },
        cell: ({ row }) => <span className="tabular-nums">{row.original.courseCount}</span>,
      },
      {
        id: 'state',
        header: 'Trạng thái',
        enableSorting: false,
        meta: { className: 'w-32' },
        cell: ({ row }) => (
          <Status tone={row.original.active ? 'success' : 'neutral'}>{row.original.active ? 'Đang dùng' : 'Đã ẩn'}</Status>
        ),
      },
      ...(readOnly
        ? []
        : [
            {
              id: 'actions',
              header: 'Thao tác',
              enableSorting: false,
              meta: { className: 'w-28 text-right' },
              cell: ({ row }) => (
                <RowActions>
                  <IconAction
                    label="Sửa loại khóa"
                    icon={Pencil}
                    disabled={busy}
                    onClick={() => setEditing({ label: row.original })}
                  />
                  <IconAction
                    label={row.original.courseCount > 0 ? 'Đang có khóa dùng, hãy ẩn thay vì xóa' : 'Xóa loại khóa'}
                    icon={Trash2}
                    variant="danger"
                    disabled={busy || row.original.courseCount > 0}
                    onClick={() => {
                      setError('')
                      setDeleting(row.original)
                    }}
                  />
                </RowActions>
              ),
            } satisfies ColumnDef<CourseLabel>,
          ]),
    ],
    [busy, readOnly]
  )

  return (
    <section className="flex flex-col gap-5">
      <PageHeading
        title={title}
        readOnly={readOnly}
        action={
          !readOnly && (
            <Button onClick={() => setEditing({ label: null })} disabled={busy || resource.status !== 'ready'}>
              <Plus size={16} />
              Thêm loại khóa
            </Button>
          )
        }
      />
      {navigation}
      {notice && (
        <Notice tone="info">
          <span role="status">{notice}</span>
        </Notice>
      )}
      {error && !deleting && (
        <Notice tone="danger">
          <span role="alert">{error}</span>
        </Notice>
      )}
      <ScheduleResourceState skeleton="table" status={resource.status} errorMessage={resource.errorMessage} onRetry={resource.reload}>
        {(resource.data ?? []).length === 0 ? (
          <Notice tone="warning">Chưa có loại khóa nào.</Notice>
        ) : (
          <Card padding="none" className="overflow-hidden">
            <DataTable columns={columns} data={resource.data ?? []} getRowKey={(label) => label.id} />
          </Card>
        )}
      </ScheduleResourceState>

      {editing && (
        <CourseLabelEditorDialog
          key={editing.label?.id ?? 'new'}
          label={editing.label}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            setNotice('Đã lưu loại khóa.')
            resource.reload()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Xóa loại khóa?"
          description={
            <>
              <strong>{deleting.name}</strong>
              {error && (
                <span role="alert" className="mt-2 block text-danger">
                  {error}
                </span>
              )}
            </>
          }
          cancelLabel="Hủy"
          confirmLabel="Xóa loại khóa"
          variant="danger"
          busy={busy}
          busyLabel="Đang xóa..."
          onCancel={() => {
            if (!busy) setDeleting(null)
          }}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </section>
  )
}
