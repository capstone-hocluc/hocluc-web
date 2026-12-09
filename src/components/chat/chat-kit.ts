import type { ComponentProps, ComponentType } from 'react'
import type { ChatStatus } from '../../types/chat'
import type StudentButton from '../ui/Button'
import type StudentNotice from '../ui/Notice'

/**
 * The action primitive a chat pane renders with: the console's own button inside the console, the student's
 * inside the student shell. Both take the same few props, so the panes are written once.
 */
export type ChatButton = ComponentType<
  Pick<
    ComponentProps<typeof StudentButton>,
    'type' | 'appearance' | 'size' | 'disabled' | 'className' | 'children' | 'onClick' | 'aria-label'
  >
>

/** The matching inline banner, for the same reason. */
export type ChatNotice = ComponentType<
  Pick<ComponentProps<typeof StudentNotice>, 'tone' | 'children' | 'role'>
>

/** One conversation as its list row shows it, already reduced to what the row renders. */
export interface ChatListRowData {
  id: string
  name: string
  /** Whose initials lead the row, when that is not the row's own subject. */
  avatar?: string
  updatedAt: string
  line: string
  status: ChatStatus
  statusLabel: string
  unread: number
}
