import { useState, type PropsWithChildren } from 'react'
import { useAuiState } from '@assistant-ui/react'
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from '@/components/assistant-ui/elements/tool-group.aui'
import type { ThreadGroupPart } from '@/components/assistant-ui/elements/thread.aui'

/** A few calls in a row stay as lines; more fold into assistant-ui's tool group. */
const SHOWN_CALLS = 3

/**
 * Calls of a stage that follow each other. A long run of them ("Đọc yêu cầu của dạng câu" for every pattern) folds
 * into one line that says what they did and how many times, open on a click.
 */
export function StepList({ group, children }: PropsWithChildren<{ group: ThreadGroupPart }>) {
  const [open, setOpen] = useState(false)
  // Each call's name is its line's label (see StepCall).
  const names = useAuiState(({ message }) =>
    group.indices
      .map((at) => message.parts[at])
      .flatMap((part) => (part?.type === 'tool-call' ? [part.toolName] : []))
      .join('\n')
  )
  const count = group.indices.length
  if (count <= SHOWN_CALLS) return <>{children}</>
  const distinct = new Set(names.split('\n'))
  const label = distinct.size === 1 ? `${[...distinct][0]} · ${count} lần` : `${count} bước`
  return (
    <ToolGroupRoot variant="ghost" open={open} onOpenChange={setOpen}>
      <ToolGroupTrigger count={count} label={label} active={group.status.type === 'running'} />
      <ToolGroupContent>{children}</ToolGroupContent>
    </ToolGroupRoot>
  )
}
