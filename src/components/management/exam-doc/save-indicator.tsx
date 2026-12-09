import { AlertCircle, AlertTriangle, Check, LoaderCircle, Pencil, type LucideIcon } from '../../console/icons'
import { cn } from '../../../lib/cn'
import type { SaveState } from './exam-doc-context'

const SAVE_STATES: Record<SaveState, { label: string; icon: LucideIcon; iconClass: string }> = {
  saved: { label: 'Đã lưu', icon: Check, iconClass: 'text-success-500' },
  saving: {
    label: 'Đang lưu…',
    icon: LoaderCircle,
    iconClass: 'text-icon-tertiary motion-safe:animate-spin',
  },
  unsaved: { label: 'Chưa lưu', icon: Pencil, iconClass: 'text-icon-tertiary' },
  error: { label: 'Chưa lưu được', icon: AlertCircle, iconClass: 'text-error-500' },
  conflict: { label: 'Có bản mới hơn', icon: AlertTriangle, iconClass: 'text-warning-500' },
}

/** Whether the open document is saved, beside its title. `error`: why the last save failed, as the tooltip of "Chưa lưu được". */
export default function SaveIndicator({ state, error }: { state: SaveState; error?: string | null }) {
  const { label, icon: Icon, iconClass } = SAVE_STATES[state]
  return (
    <span
      role="status"
      title={state === 'error' ? (error ?? undefined) : undefined}
      className="inline-flex shrink-0 items-center gap-1 text-xs whitespace-nowrap text-text-tertiary"
    >
      <Icon aria-hidden size={13} className={cn('shrink-0', iconClass)} />
      {label}
    </span>
  )
}
