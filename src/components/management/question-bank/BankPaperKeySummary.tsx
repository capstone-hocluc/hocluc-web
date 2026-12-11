import type { BankKeyResult } from '../../../services/questionBankService'
import { Skeleton } from '../../tailgrids/core/skeleton'

export default function BankPaperKeySummary({ result }: { result: BankKeyResult | null }) {
  const rows = [
    { label: 'Câu khớp', value: result?.matchedCount },
    { label: 'Đã sửa và gửi duyệt', value: result?.changedNumbers },
    { label: 'Bỏ qua', value: result?.skippedNumbers },
    { label: 'Số câu không có trong đề', value: result?.unmatchedNumbers },
  ]

  return (
    <dl aria-busy={!result} className="divide-y divide-card-border rounded-lg border border-card-border">
      {rows.map(({ label, value }) => (
        <div key={label} className="grid min-h-11 grid-cols-2 items-center gap-3 px-3 py-2 text-sm">
          <dt className="font-medium text-text-primary">{label}</dt>
          <dd className="break-words text-text-secondary">
            {value === undefined ? <Skeleton className="w-20" /> : Array.isArray(value)
              ? (value.length ? value.length + ' câu (' + value.join(', ') + ')' : '0 câu')
              : value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
