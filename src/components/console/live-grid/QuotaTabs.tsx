import { useState, type ReactNode } from 'react'
import { quotaLabel } from '../../../lib/liveWeekGrid'
import type { GridQuota } from '../../../services/liveWeekService'
import { Tabs, TabsContent } from '../../ui/Tabs'
import { ConsoleSubTabsList, ConsoleSubTabsTrigger } from '../tabs'

interface Props<T extends GridQuota> {
  quotas: T[]
  listClassName?: string
  children: (quota: T) => ReactNode
}

export default function QuotaTabs<T extends GridQuota>({ quotas, listClassName, children }: Props<T>) {
  const [selected, setSelected] = useState('')
  const quota = quotas.find((item) => item.quotaId === selected) ?? quotas[0]
  if (!quota) return <p className="text-sm text-text-secondary">Chưa có chỉ tiêu.</p>
  if (quotas.length === 1) return <>{children(quota)}</>

  const label = (item: T) =>
    quotas.some((other) => other.quotaId !== item.quotaId && quotaLabel(other) === quotaLabel(item))
      ? `${quotaLabel(item)} · ${item.phaseName}`
      : quotaLabel(item)

  return (
    <Tabs value={quota.quotaId} onValueChange={setSelected} className="space-y-4">
      <ConsoleSubTabsList aria-label="Chỉ tiêu" className={listClassName}>
        {quotas.map((item) => (
          <ConsoleSubTabsTrigger key={item.quotaId} value={item.quotaId}>
            {label(item)}
          </ConsoleSubTabsTrigger>
        ))}
      </ConsoleSubTabsList>
      <TabsContent key={quota.quotaId} value={quota.quotaId}>
        {children(quota)}
      </TabsContent>
    </Tabs>
  )
}
