import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import DataTable from '../../console/data-table'
import type {
  AiModelUsage,
  AiProviderStatus,
  AiUsageTotals,
} from '../../../services/aiSettingsService'
import ModelPriceDialog from './ModelPriceDialog'
import { formatCount, formatTokens, formatUsd } from './providerStatus'

const modelColumns: ColumnDef<AiModelUsage>[] = [
  {
    id: 'model',
    header: 'Model',
    cell: ({ row }) => <span className="font-medium">{row.original.model || 'Không rõ'}</span>,
  },
  {
    id: 'calls',
    header: 'Lượt gọi',
    cell: ({ row }) => (
      <span className="whitespace-nowrap">
        {formatCount(row.original.calls)}
        {row.original.failures > 0 && (
          <span className="text-danger"> · {formatCount(row.original.failures)} lỗi</span>
        )}
      </span>
    ),
  },
  {
    id: 'tokens',
    header: 'Token vào / ra',
    cell: ({ row }) => (
      <span className="whitespace-nowrap">
        {formatTokens(row.original.inputTokens)} / {formatTokens(row.original.outputTokens)}
      </span>
    ),
  },
]

/** What a period's line leaves out, for the hover: its tokens and failures. */
function periodDetail(totals: AiUsageTotals) {
  const tokens = `${formatTokens(totals.inputTokens + totals.outputTokens)} token`
  return totals.failures > 0 ? `${tokens} · ${formatCount(totals.failures)} lỗi` : tokens
}

/**
 * What the provider has been used for, beyond the 30-day totals its row already shows: calls and cost by
 * period on one line, then each model.
 */
export default function ProviderUsage({
  status,
  refreshStatus,
}: {
  status: AiProviderStatus
  refreshStatus: () => Promise<void>
}) {
  const [editingModel, setEditingModel] = useState<AiModelUsage | null>(null)
  const columns = useMemo<ColumnDef<AiModelUsage>[]>(
    () => [
      ...modelColumns,
      {
        id: 'price',
        header: 'Giá / triệu token',
        cell: ({ row }) => {
          const model = row.original
          const { inputUsdPerMillion, outputUsdPerMillion } = model
          return (
            <div className="flex flex-wrap items-center gap-x-2">
              <span title="Giá token vào / ra" className="whitespace-nowrap">
                {inputUsdPerMillion == null || outputUsdPerMillion == null
                  ? 'Chưa có giá'
                  : `${formatUsd(inputUsdPerMillion)} / ${formatUsd(outputUsdPerMillion)}`}
              </span>
              {model.model && (
                <Button
                  appearance="ghost"
                  size="sm"
                  aria-label={`Sửa giá ${model.model}`}
                  onClick={() => setEditingModel(model)}
                >
                  Sửa giá
                </Button>
              )}
            </div>
          )
        },
      },
      {
        id: 'cost',
        header: 'Chi phí (USD)',
        cell: ({ row }) => (row.original.costUsd == null ? '—' : formatUsd(row.original.costUsd)),
      },
    ],
    []
  )
  const periods = [
    { label: 'Hôm nay', totals: status.today },
    { label: '7 ngày', totals: status.week },
    { label: '30 ngày', totals: status.month },
  ]
  return (
    <section aria-label="Lượt dùng" className="flex flex-col gap-3">
      <dl className="flex flex-wrap gap-x-10 gap-y-1 text-sm">
        {periods.map(({ label, totals }) => (
          <div key={label} className="flex items-baseline gap-2" title={periodDetail(totals)}>
            <dt className="text-text-tertiary">{label}</dt>
            <dd className="font-semibold text-text-primary">{formatCount(totals.calls)} lượt</dd>
            {totals.costUsd != null && (
              <dd
                className="text-text-secondary"
                title={totals.costComplete === false ? 'Một số model chưa có giá.' : undefined}
              >
                {`${totals.costComplete === false ? '≥ ' : ''}${formatUsd(totals.costUsd)}`}
              </dd>
            )}
          </div>
        ))}
      </dl>
      {status.health === 'ERROR' && status.lastError && (
        <p className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">
          {status.lastError}
        </p>
      )}
      {status.models.length > 0 && (
        <DataTable columns={columns} data={status.models} getRowKey={(row) => row.model} />
      )}
      {editingModel && (
        <ModelPriceDialog
          provider={status.provider}
          model={editingModel}
          refreshStatus={refreshStatus}
          onClose={() => setEditingModel(null)}
        />
      )}
    </section>
  )
}
