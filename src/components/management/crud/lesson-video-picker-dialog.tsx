import { useState } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import { SearchInput } from '../../console/filter-toolbar'
import { RefreshCw } from '../../console/icons'
import { Checkbox } from '../../tailgrids/core/checkbox'
import { Pagination } from '../../tailgrids/core/pagination'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getVideoLibrary } from '../../../services/videoLibraryService'
import { addLessonVideo } from '../../../services/lessonAdminService'
import { crudError } from './crud-errors'
import { formatVideoDuration } from '../video-library/video-library-format'
import VideoThumb from '../video-library/video-thumb'

/** Picks library videos to attach to the lesson; videos already in the lesson are ticked and locked. */
export default function LessonVideoPickerDialog({
  lessonId,
  attachedFileIds,
  onClose,
  onAdded,
}: {
  lessonId: string
  attachedFileIds: string[]
  onClose: () => void
  onAdded: () => void
}) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState<{ q?: string; page: number }>({ page: 0 })
  const resource = useScheduleResource(`lesson-video-picker:${query.q ?? ''}:${query.page}`, () =>
    getVideoLibrary({ q: query.q, page: query.page, size: 20 })
  )
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const attached = new Set(attachedFileIds)

  async function add() {
    if (busy || selected.size === 0) return
    setBusy(true)
    setError('')
    const failed = new Set<string>()
    for (const fileId of selected) {
      try {
        await addLessonVideo(lessonId, { fileId })
      } catch (err) {
        failed.add(fileId)
        setError(crudError(err))
      }
    }
    setBusy(false)
    onAdded()
    if (failed.size === 0) onClose()
    else setSelected(failed)
  }

  return (
    <ConsoleDialog
      open
      title="Chọn từ thư viện"
      onClose={onClose}
      maxWidth={640}
      dismissable={!busy}
      footer={
        <>
          <Button appearance="outline" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button onClick={() => void add()} disabled={busy || selected.size === 0}>
            {busy
              ? 'Đang thêm...'
              : `Thêm vào bài${selected.size > 0 ? ` (${selected.size})` : ''}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error && (
          <Notice tone="danger">
            <span role="alert">{error}</span>
          </Notice>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setQuery((old) => ({ q: search.trim() || undefined, page: 0 }))
          }}
        >
          <SearchInput
            ariaLabel="Tìm video trong thư viện"
            placeholder="Tìm theo tên video"
            maxLength={200}
            value={search}
            onChange={setSearch}
            className="sm:max-w-none"
          />
        </form>
        {resource.status === 'loading' || resource.status === 'idle' ? (
          <div role="status" aria-label="Đang tải" className="flex flex-col">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="flex items-center gap-3 border-b border-card-border py-3 last:border-b-0"
              >
                <Skeleton className="size-4 shrink-0 rounded" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
          </div>
        ) : resource.status !== 'ready' ? (
          <Notice tone="danger">
            {resource.errorMessage || 'Không tải được thư viện video.'}
            <Button size="sm" appearance="outline" onClick={resource.reload}>
              <RefreshCw size={14} />
              Thử lại
            </Button>
          </Notice>
        ) : (resource.data?.content ?? []).length === 0 ? (
          <p className="py-4 text-center text-sm text-text-tertiary">Không có video nào khớp.</p>
        ) : (
          <ul className="flex list-none flex-col">
            {(resource.data?.content ?? []).map((video) => (
              <li key={video.fileId} className="border-b border-card-border py-3 last:border-b-0">
                <Checkbox
                  className="w-full"
                  isSelected={attached.has(video.fileId) || selected.has(video.fileId)}
                  isDisabled={busy || attached.has(video.fileId)}
                  onChange={(checked) =>
                    setSelected((old) => {
                      const next = new Set(old)
                      if (checked) next.add(video.fileId)
                      else next.delete(video.fileId)
                      return next
                    })
                  }
                >
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <VideoThumb
                      fileId={video.fileId}
                      duration={video.durationSeconds && video.durationSeconds > 0
                        ? formatVideoDuration(video.durationSeconds)
                        : undefined}
                      className="w-20"
                    />
                    <span className="truncate text-sm font-medium text-text-primary">
                      {video.fileName}
                    </span>
                    <span className="sr-only">{formatVideoDuration(video.durationSeconds)}</span>
                  </span>
                </Checkbox>
              </li>
            ))}
          </ul>
        )}
        {(resource.data?.totalPages ?? 0) > 1 && (
          <Pagination
            currentPage={query.page + 1}
            totalPages={resource.data?.totalPages ?? 1}
            onPageChange={(page) => setQuery((old) => ({ ...old, page: page - 1 }))}
            sideLayout="icon"
          />
        )}
      </div>
    </ConsoleDialog>
  )
}
