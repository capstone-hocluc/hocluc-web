import { useRef, useState, type ReactNode } from 'react'
import Button from '../../console/button'
import Card from '../../console/card'
import ConfirmDialog from '../../console/confirm-dialog'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import DataTable from '../../console/data-table'
import ScheduleResourceState from '../../console/schedule/schedule-resource-state'
import { FilterGroup, FilterSelect, FilterToolbar, SearchInput } from '../../console/filter-toolbar'
import { Plus } from '../../console/icons'
import { Pagination } from '../../tailgrids/core/pagination'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { VIDEO_UPLOAD_TYPES } from '../../../services/fileService'
import {
  deleteLibraryVideo,
  getVideoLibrary,
  type VideoLibraryItem,
  type VideoUsageFilter,
} from '../../../services/videoLibraryService'
import { crudError } from '../crud/crud-errors'
import { videoLibraryColumns } from './video-library-columns'
import { useVideoUploads } from './use-video-uploads'
import VideoUploadList from './video-upload-list'
import VideoPreviewDialog from './video-preview-dialog'
import VideoAttachDialog from './video-attach-dialog'

const USAGE_OPTIONS: { id: VideoUsageFilter; label: string }[] = [
  { id: 'ALL', label: 'Tất cả video' },
  { id: 'USED', label: 'Đang dùng' },
  { id: 'UNUSED', label: 'Chưa dùng' },
]

export default function VideoLibraryScreen({
  readOnly = false,
  title,
  navigation,
}: {
  readOnly?: boolean
  title: string
  navigation?: ReactNode
}) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState<{ q?: string; usage: VideoUsageFilter; page: number }>({
    usage: 'ALL',
    page: 0,
  })
  const resource = useScheduleResource(
    `video-library:${query.q ?? ''}:${query.usage}:${query.page}`,
    () => getVideoLibrary({ q: query.q, usage: query.usage, page: query.page, size: 20 })
  )
  const uploads = useVideoUploads(resource.reload)
  const [preview, setPreview] = useState<VideoLibraryItem | null>(null)
  const [attaching, setAttaching] = useState<VideoLibraryItem | null>(null)
  const [deleting, setDeleting] = useState<VideoLibraryItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  async function confirmDelete() {
    if (!deleting || busy) return
    setBusy(true)
    setError('')
    try {
      await deleteLibraryVideo(deleting.fileId)
      setNotice('Đã xóa video khỏi thư viện.')
      setDeleting(null)
      resource.reload()
    } catch (err) {
      setError(crudError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeading
        title={title}
        readOnly={readOnly}
        action={
          !readOnly && (
            <Button onClick={() => fileInput.current?.click()}>
              <Plus size={16} />
              Tải video
            </Button>
          )
        }
      />
      {navigation}
      {!readOnly && (
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={VIDEO_UPLOAD_TYPES.join(',')}
          aria-label="Chọn video tải lên"
          className="sr-only"
          onChange={(event) => {
            uploads.start(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />
      )}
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
      <Card padding="none" className="overflow-hidden">
        <FilterToolbar>
          <form
            className="w-full sm:max-w-sm sm:min-w-40 sm:flex-1"
            onSubmit={(event) => {
              event.preventDefault()
              setQuery((old) => ({ ...old, q: search.trim() || undefined, page: 0 }))
            }}
          >
            <SearchInput
              ariaLabel="Tìm video"
              placeholder="Tìm theo tên video"
              maxLength={200}
              value={search}
              onChange={setSearch}
              className="sm:max-w-none"
            />
          </form>
          <FilterGroup>
            <FilterSelect
              ariaLabel="Lọc video theo sử dụng"
              className="w-40 sm:w-40"
              value={query.usage}
              options={USAGE_OPTIONS}
              onChange={(usage) =>
                setQuery((old) => ({ ...old, usage: usage as VideoUsageFilter, page: 0 }))
              }
            />
          </FilterGroup>
        </FilterToolbar>
        <VideoUploadList uploads={uploads.uploads} onDismiss={uploads.dismiss} />
        <ScheduleResourceState
          skeleton="table"
          inset
          status={resource.status}
          errorMessage={resource.errorMessage}
          onRetry={resource.reload}
          empty={(resource.data?.content.length ?? 0) === 0 && uploads.uploads.length === 0}
          emptyMessage={
            query.q || query.usage !== 'ALL' ? 'Không có video nào khớp.' : 'Chưa có video nào.'
          }
        >
          <DataTable
            columns={videoLibraryColumns({
              readOnly,
              busy,
              onAttach: (item) => {
                setNotice('')
                setAttaching(item)
              },
              onDelete: (item) => {
                setError('')
                setDeleting(item)
              },
            })}
            data={resource.data?.content ?? []}
            onRowClick={(video) => setPreview(video)}
            getRowKey={(video) => video.fileId}
          />
          <div className="flex flex-col gap-3 border-t border-card-border px-5 py-4">
            <p className="text-sm text-text-tertiary">{resource.data?.totalElements ?? 0} video</p>
            {(resource.data?.totalPages ?? 0) > 1 && (
              <Pagination
                currentPage={query.page + 1}
                totalPages={resource.data?.totalPages ?? 1}
                onPageChange={(page) => setQuery((old) => ({ ...old, page: page - 1 }))}
                sideLayout="icon"
              />
            )}
          </div>
        </ScheduleResourceState>
      </Card>

      {preview && <VideoPreviewDialog video={preview} onClose={() => setPreview(null)} />}
      {attaching && (
        <VideoAttachDialog
          video={attaching}
          onClose={() => setAttaching(null)}
          onAttached={(lessonTitle) => {
            setAttaching(null)
            setNotice(`Đã thêm video vào bài "${lessonTitle}".`)
            resource.reload()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Xóa video?"
          description={
            <>
              <strong>{deleting.fileName}</strong>. Video sẽ bị xóa khỏi thư viện và kho lưu trữ.
              {error && (
                <span role="alert" className="mt-2 block text-danger">
                  {error}
                </span>
              )}
            </>
          }
          cancelLabel="Hủy"
          confirmLabel="Xóa video"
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
