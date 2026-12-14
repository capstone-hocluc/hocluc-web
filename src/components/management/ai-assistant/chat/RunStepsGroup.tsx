import type { PropsWithChildren } from 'react'
import { useAuiState } from '@assistant-ui/react'
import { formatDuration } from '@/components/assistant-ui/elements/format-duration'
import type { ThreadGroupPart } from '@/components/assistant-ui/elements/thread.aui'
import { useElapsed, type StepTiming } from './use-elapsed'

/**
 * Paper readings keep their run timer. A finished reply folds its steps into one line that says how long the whole
 * run took; while it runs, each stage shows its own time.
 */
export function RunStepsGroup({ group, children }: PropsWithChildren<{ group: ThreadGroupPart }>) {
  const paperReading = useAuiState(({ message }) => Boolean(message.metadata.custom?.reading))
  const runTime = useAuiState(({ message }) => message.metadata.custom?.runTime as StepTiming | undefined)
  const status = useAuiState(({ message }) => message.status?.type)
  const running = status === 'running'
  const elapsed = useElapsed(paperReading ? runTime ?? group.timing : undefined, paperReading && running)
  const total = useElapsed(paperReading || running ? undefined : runTime ?? group.timing, false)
  if (!paperReading && !running) {
    return (
      <details data-slot="aui_chain-of-thought" className="mb-2 text-sm text-muted-foreground">
        <summary className="cursor-pointer py-1 hover:text-foreground">
          Các bước thực hiện
          {total !== undefined && <span className="tabular-nums"> · {formatDuration(total)}</span>}
        </summary>
        {children}
      </details>
    )
  }
  return (
    <div data-slot="aui_chain-of-thought">
      {paperReading && elapsed !== undefined && (
        <p data-slot="run-time" className="m-0 py-1 text-xs text-muted-foreground tabular-nums">
          {running
            ? `Đang làm · ${formatDuration(elapsed)}`
            : status === 'incomplete'
              ? `Dừng sau ${formatDuration(elapsed)}`
              : `Đã làm trong ${formatDuration(elapsed)}`}
        </p>
      )}
      {children}
    </div>
  )
}
