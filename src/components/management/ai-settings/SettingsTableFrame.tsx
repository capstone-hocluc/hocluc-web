import type { ReactNode } from 'react'

/** The bordered box every table on the AI settings page sits in. */
export default function SettingsTableFrame({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-card-border bg-card-background">
      {children}
    </div>
  )
}
