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
import {
  deleteCourseTrack,
  getCourseTracks,
  trackRoundLabel,
  type CourseTrack,
} from '../../../services/courseTrackService'
import { crudError } from './crud-errors'
import CourseTrackEditorDialog from './course-track-editor-dialog'

/** The roadmap tracks an administrator sets up. A track in use is hidden, not deleted. */
export default function CourseTrackManagement({
  readOnly = false,
  title,
  navigation,
}: {
  readOnly?: boolean
  title: string
  navigation?: ReactNode
}) {
  const resource = useScheduleResource('course-tracks', getCourseTracks)
  const [editing, setEditing] = useState<{ track: CourseTrack | null } | null>(null)
  const [deleting, setDeleting] = useState<CourseTrack | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function confirmDelete() {
    if (!deleting || busy) return
    setBusy(true)
    setError('')
    try {
      await deleteCourseTrack(deleting.id)
      setNotice(`Đã xóa hướng lộ trình “${deleting.name}”.`)
      setDeleting(null)
      resource.reload()
    } catch (err) {
      setError(crudError(err))
    } finally {
      setBusy(false)
    }
  }

  const columns = useMemo<ColumnDef<CourseTrack>[]>(
    () => [
      {
        id: 'name',
        header: 'Hướng lộ trình',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-medium text-text-primary">{row.original.name}</span>
        ),
      },
      {
        id: 'round',
        header: 'Ôn cho đợt thi',
        enableSorting: false,
        meta: { className: 'w-48' },
        cell: ({ row }) => trackRoundLabel(row.original.roundNo),
      },
      {
        id: 'courses',
        header: 'Khóa đang dùng',
        enableSorting: false,
        meta: { className: 'w-28' },
        cell: ({ row }) => <span className="tabular-nums">{row.original.courseCount} khóa</span>,
      },
      {
        id: 'state',
        header: 'Trạng thái',
        enableSorting: false,
        meta: { className: 'w-32' },
        cell: ({ row }) => (
          <Status tone={row.original.active ? 'success' : 'neutral'}>
            {row.original.active ? 'Đang dùng' : 'Đã ẩn'}
          </Status>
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
                    label="Sửa hướng lộ trình"
                    icon={Pencil}
                    disabled={busy}
                    onClick={() => setEditing({ track: row.original })}
                  />
                  <IconAction
                    label={
                      row.original.courseCount > 0
                        ? 'Đang có khóa dùng hướng này, hãy ẩn thay vì xóa'
                        : 'Xóa hướng lộ trình'
                    }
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
            } satisfies ColumnDef<CourseTrack>,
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
            <Button
              onClick={() => setEditing({ track: null })}
              disabled={busy || resource.status !== 'ready'}
            >
              <Plus size={16} />
              Thêm hướng lộ trình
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
      <ScheduleResourceState
        skeleton="table"
        status={resource.status}
        errorMessage={resource.errorMessage}
        onRetry={resource.reload}
      >
        {(resource.data ?? []).length === 0 ? (
          <Notice tone="warning">Chưa có hướng lộ trình nào.</Notice>
        ) : (
          <Card padding="none" className="overflow-hidden">
            <DataTable
              columns={columns}
              data={resource.data ?? []}
              getRowKey={(track) => track.id}
            />
          </Card>
        )}
      </ScheduleResourceState>

      {editing && (
        <CourseTrackEditorDialog
          key={editing.track?.id ?? 'new'}
          track={editing.track}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            setNotice('Đã lưu hướng lộ trình.')
            resource.reload()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Xóa hướng lộ trình?"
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
          confirmLabel="Xóa hướng lộ trình"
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
