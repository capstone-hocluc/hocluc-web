import Notice from '../../console/notice'
import Status from '../../console/status'
import { useAiWorkers } from '../../../hooks/useAiWorkers'
import AiWorkersStatusSkeleton from './AiWorkersStatusSkeleton'

function Lane({ label, running, slots, pending }: { label: string; running: number; slots: number; pending: number }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-text-subtle">{label}</span>
      <span className="font-semibold text-text-primary tabular-nums">
        {running}/{slots}
      </span>
      {pending > 0 && <span className="text-text-subtle tabular-nums">· chờ {pending}</span>}
    </div>
  )
}

/** Whether a worker is running the AI jobs, and how full each lane of the queue is. */
export default function AiWorkersStatus() {
  const { load, loading, error } = useAiWorkers()
  if (loading) return <AiWorkersStatusSkeleton />
  if (!load) return error ? <Notice tone="warning">{error}</Notice> : null
  const running = load.workers > 0
  return (
    <div className="flex flex-col gap-3">
      {!running && (
        <Notice tone="danger">
          AI đang tạm ngừng: không có máy xử lý nào chạy. Yêu cầu mới được giữ lại và chạy khi máy xử lý bật lại.
        </Notice>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-card-border bg-card-background px-4 py-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-text-subtle">Máy xử lý AI</span>
          {running ? (
            <Status tone="success">{load.workers} đang chạy</Status>
          ) : (
            <Status tone="danger">Mất kết nối</Status>
          )}
        </div>
        <Lane label="Đề lớn, đọc đề" running={load.heavyRunning} slots={load.heavySlots} pending={load.heavyPending} />
        <Lane
          label="Trợ lý, sửa câu"
          running={load.interactiveRunning}
          slots={load.interactiveSlots}
          pending={load.interactivePending}
        />
      </div>
    </div>
  )
}
