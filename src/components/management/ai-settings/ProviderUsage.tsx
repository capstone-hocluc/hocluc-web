import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import DataTable from '../../console/data-table'
import type { AiModelUsage, AiProviderStatus } from '../../../services/aiSettingsService'
import ModelPriceDialog from './ModelPriceDialog'
import { formatCount, formatTime, formatTokens, formatUsd } from './providerStatus'

const modelColumns: ColumnDef<AiModelUsage>[] = [
  {
    id: 'model',
    header: 'Model',
    cell: ({ row }) => <span className="font-medium">{row.original.model || 'Không rõ'}</span>,
  },
  { id: 'calls', header: 'Lượt gọi', cell: ({ row }) => formatCount(row.original.calls) },
  {
    id: 'failures',
    header: 'Lỗi',
    cell: ({ row }) =>
      row.original.failures > 0 ? (
        <span className="text-danger">{formatCount(row.original.failures)}</span>
      ) : (
        <span className="text-text-subtle">0</span>
      ),
  },
  { id: 'input', header: 'Token vào', cell: ({ row }) => formatTokens(row.original.inputTokens) },
  { id: 'output', header: 'Token ra', cell: ({ row }) => formatTokens(row.original.outputTokens) },
]

/** What the provider has been used for: totals by period, its latest answer and failure, and each model. */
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
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {periods.map(({ label, totals }) => (
          <div
            key={label}
            className="rounded-lg border border-card-border bg-card-background px-3 py-2.5"
          >
            <dt className="text-xs text-text-tertiary">{label}</dt>
            <dd className="mt-1 text-lg font-semibold text-text-primary">
              {formatCount(totals.calls)} lượt
            </dd>
            <dd className="text-xs text-text-secondary">
              {formatTokens(totals.inputTokens + totals.outputTokens)} token
              {totals.failures > 0 && (
                <span className="text-danger"> · {formatCount(totals.failures)} lỗi</span>
              )}
            </dd>
            <dd
              className="text-sm font-medium text-text-primary"
              title={
                totals.costUsd != null && totals.costComplete === false
                  ? 'Một số model chưa có giá.'
                  : undefined
              }
            >
              {totals.costUsd == null
                ? '—'
                : `${totals.costComplete === false ? '≥ ' : ''}${formatUsd(totals.costUsd)}`}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-text-secondary">
        Gọi được gần nhất: {formatTime(status.lastSuccessAt)} · Lỗi gần nhất:{' '}
        {formatTime(status.lastFailureAt)}
      </p>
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
