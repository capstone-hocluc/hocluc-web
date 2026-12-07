import { cn } from '../../lib/cn'

export type AlertTone = 'default' | 'info' | 'success' | 'warning' | 'danger'

const SURFACE: Record<AlertTone, string> = {
  default: 'border-card-border bg-card-background',
  info: 'border-alert-info-border bg-alert-info-background',
  success: 'border-alert-success-border bg-alert-success-background',
  warning: 'border-alert-warning-border bg-alert-warning-background',
  danger: 'border-alert-danger-border bg-alert-danger-background',
}

/** The box Alert and Notice share: a faint fill and border in the tone's colour. */
export const alertSurface = (tone: AlertTone) =>
  cn('relative flex items-start gap-3 rounded-xl border p-4 text-sm', SURFACE[tone])
