import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import Card from '../../console/card'
import ConfirmDialog from '../../console/confirm-dialog'
import DataTable from '../../console/data-table'
import EmptyState from '../../console/empty-state'
import { IconAction, RowActions } from '../../console/icon-action'
import { Pencil, Plus, Trash2 } from '../../console/icons'
import Notice from '../../console/notice'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import Status from '../../console/status'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getErrorMessage } from '../../../lib/errors'
import {
  deleteAdminTeacherDocumentType,
  getAdminTeacherDocumentTypes,
  type TeacherDocumentType,
} from '../../../services/teacherDocumentService'
import TeacherDocumentTypeDialog from './TeacherDocumentTypeDialog'

export default function TeacherDocumentTypesTab() {
  const resource = useScheduleResource(
    'admin-teacher-document-types',
    getAdminTeacherDocumentTypes
  )
  const [editing, setEditing] = useState<{ item: TeacherDocumentType | null } | null>(null)
  const [deleting, setDeleting] = useState<TeacherDocumentType | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [notice, setNotice] = useState('')

  const types = useMemo(
    () => [...(resource.data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder),
    [resource.data]
  )

  const confirmDelete = async () => {
    if (!deleting || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await deleteAdminTeacherDocumentType(deleting.id)
      setNotice(`Đã xóa loại giấy tờ “${deleting.name}”.`)
      setDeleting(null)
      resource.reload()
    } catch (error) {
      setDeleteError(getErrorMessage(error))
    } finally {
      setDeleteBusy(false)
    }
  }

  const columns = useMemo<ColumnDef<TeacherDocumentType>[]>(
    () => [
      {
        id: 'name',
        header: 'Loại giấy tờ',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium text-text-primary">{row.original.name}</p>
            {row.original.description && (
              <p className="truncate text-xs text-text-tertiary">{row.original.description}</p>
            )}
          </div>
        ),
      },
      {
        id: 'required',
        header: 'Bắt buộc',
        enableSorting: false,
        meta: { className: 'w-32' },
        cell: ({ row }) => (
          <Status tone={row.original.required ? 'info' : 'neutral'}>
            {row.original.required ? 'Bắt buộc' : 'Tùy chọn'}
          </Status>
        ),
      },
      {
        id: 'active',
        header: 'Trạng thái',
        enableSorting: false,
        meta: { className: 'w-32' },
        cell: ({ row }) => (
          <Status tone={row.original.active ? 'success' : 'neutral'}>
            {row.original.active ? 'Đang dùng' : 'Đã ẩn'}
          </Status>
        ),
      },
      {
        id: 'order',
        header: 'Thứ tự',
        enableSorting: false,
        meta: { className: 'w-24 text-right' },
        cell: ({ row }) => <span className="tabular-nums">{row.original.displayOrder}</span>,
      },
      {
        id: 'actions',
        header: 'Thao tác',
        enableSorting: false,
        meta: { className: 'w-28 text-right' },
        cell: ({ row }) => (
          <RowActions>
            <IconAction
              label="Sửa loại giấy tờ"
              icon={Pencil}
              disabled={deleteBusy}
              onClick={() => setEditing({ item: row.original })}
            />
            <IconAction
              label="Xóa loại giấy tờ"
              icon={Trash2}
              variant="danger"
              disabled={deleteBusy}
              onClick={() => {
                setDeleteError('')
                setDeleting(row.original)
              }}
            />
          </RowActions>
        ),
      },
    ],
    [deleteBusy]
  )

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          onClick={() => setEditing({ item: null })}
          disabled={resource.status !== 'ready'}
        >
          <Plus size={16} />
          Thêm loại giấy tờ
        </Button>
      </div>

      {notice && (
        <Notice tone="info">
          <span role="status">{notice}</span>
        </Notice>
      )}

      <ScheduleResourceState
        skeleton="table"
        status={resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
      >
        {types.length === 0 ? (
          <EmptyState
            title="Chưa có loại giấy tờ nào"
            action={
              <Button size="sm" onClick={() => setEditing({ item: null })}>
                <Plus size={15} />
                Thêm loại giấy tờ
              </Button>
            }
          />
        ) : (
          <Card padding="none" className="overflow-hidden">
            <DataTable columns={columns} data={types} getRowKey={(row) => row.id} />
          </Card>
        )}
      </ScheduleResourceState>

      {editing && (
        <TeacherDocumentTypeDialog
          key={editing.item?.id ?? 'new'}
          item={editing.item}
          defaultOrder={types.length}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            setNotice('Đã lưu loại giấy tờ.')
            resource.reload()
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Xóa loại giấy tờ?"
          description={
            <>
              <strong>{deleting.name}</strong>
              {deleteError && (
                <span role="alert" className="mt-2 block text-danger">
                  {deleteError}
                </span>
              )}
            </>
          }
          cancelLabel="Hủy"
          confirmLabel="Xóa"
          variant="danger"
          busy={deleteBusy}
          busyLabel="Đang xóa..."
          onCancel={() => {
            if (!deleteBusy) setDeleting(null)
          }}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  )
}
