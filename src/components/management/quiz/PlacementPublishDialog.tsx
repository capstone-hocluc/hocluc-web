import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { describeAreaSummary, UNKNOWN_AREA } from './question-area'
import { usePlacementAreaCheck } from './use-placement-area-check'

/**
 * Publishing a placement exam: how many questions each area has, and a warning for the ones with no area, which
 * the per-area chart leaves out. The exam can still be published.
 */
export default function PlacementPublishDialog({ quizId, beforeRead, note, busy, onCancel, onConfirm }: {
  quizId: string
  /** Saves what the editor still holds before the areas are read; false when it could not. */
  beforeRead?: () => Promise<boolean>
  /** What else publishing does, when it takes the place of a version in use. */
  note?: string | null
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const check = usePlacementAreaCheck(quizId, beforeRead)
  return (
    <ConsoleDialog open onClose={onCancel} title="Xuất bản đề đánh giá đầu vào?" maxWidth={480} dismissable={!busy}
      footer={<>
        <Button appearance="outline" onClick={onCancel} disabled={busy}>Hủy</Button>
        <Button onClick={onConfirm} disabled={busy}>{busy ? 'Đang xuất bản...' : 'Xuất bản'}</Button>
      </>}>
      <div className="flex flex-col gap-3 text-sm">
        {check.status === 'loading' && (
          <div role="status" aria-label="Đang đọc lĩnh vực" className="flex flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        )}
        {check.status === 'ready' && check.summary && (
          <>
            <p className="m-0 font-medium text-text-primary">{describeAreaSummary(check.summary)}</p>
            {check.summary.unknown > 0 && (
              <Notice tone="warning">
                {check.summary.unknown} câu “{UNKNOWN_AREA}” sẽ không được tính vào biểu đồ năng lực theo lĩnh vực.
              </Notice>
            )}
          </>
        )}
        {check.status === 'error' && <Notice tone="warning">{check.message}</Notice>}
        {note && <p className="m-0 text-text-tertiary">{note}</p>}
      </div>
    </ConsoleDialog>
  )
}
