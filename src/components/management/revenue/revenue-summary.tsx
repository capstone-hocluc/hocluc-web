import type { ReactNode } from 'react'
import Card from '../../console/card'
import { TrendingDown, TrendingUp } from '../../console/icons'
import { CREDIT_UNIT } from '../../../lib/credits'
import { formatVnd } from '../crud/crud-format'
import type { RevenueReport } from '../../../services/revenueService'

interface Props {
  report: RevenueReport
  previousLabel: string
}

function Figure({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2">
      <span className="text-sm font-medium text-text-secondary">{label}</span>
      <span className="text-[26px] leading-9 font-semibold tracking-[-0.5px] text-text-primary">{value}</span>
      {children}
    </Card>
  )
}

export default function RevenueSummary({ report, previousLabel }: Props) {
  const { totals, previous } = report
  const change =
    previous.revenue > 0 ? Math.round(((totals.revenue - previous.revenue) / previous.revenue) * 100) : null
  const ChangeIcon = change !== null && change < 0 ? TrendingDown : TrendingUp

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Figure label="Tổng doanh thu" value={formatVnd(totals.revenue)}>
        {change !== null && (
          <span
            className={`inline-flex items-center gap-1.5 text-sm font-medium ${
              change < 0 ? 'text-error-500' : 'text-success-500'
            }`}
          >
            <ChangeIcon size={16} aria-hidden />
            {change > 0 ? `+${change}%` : `${change}%`} so với {previousLabel}
          </span>
        )}
      </Figure>
      <Figure label="Đơn đã thanh toán" value={totals.paidOrders.toLocaleString('vi-VN')} />
      <Figure label="Khóa học" value={formatVnd(totals.courseRevenue)} />
      <Figure label={`Gói ${CREDIT_UNIT}`} value={formatVnd(totals.packRevenue)}>
        <span className="text-sm text-text-secondary">
          {totals.starsSold.toLocaleString('vi-VN')} {CREDIT_UNIT} đã bán
        </span>
      </Figure>
    </div>
  )
}