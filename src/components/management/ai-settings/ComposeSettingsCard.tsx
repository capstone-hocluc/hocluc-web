import type { ColumnDef } from '@tanstack/react-table'
import Button from '../../console/button'
import Card from '../../console/card'
import DataTable from '../../console/data-table'
import { fieldControlClass } from '../../console/form-field'
import Notice from '../../console/notice'
import Skeleton from '../../ui/Skeleton'
import { useComposeSettings } from '../../../hooks/useComposeSettings'
import { composeFields, type ComposeField } from './composeFields'

export default function ComposeSettingsCard() {
  const state = useComposeSettings()

  const columns: ColumnDef<ComposeField>[] = [
    {
      id: 'label',
      header: 'Thông số',
      cell: ({ row }) => <span className="font-medium">{row.original.label}</span>,
      meta: { className: 'w-1/3' },
    },
    {
      id: 'value',
      header: 'Giá trị',
      cell: ({ row }) => {
        const field = row.original
        return field.key === 'mathSandboxUrl' ? (
          <input
            type="url"
            aria-label={field.label}
            className={fieldControlClass}
            value={state.form.mathSandboxUrl}
            disabled={state.busy}
            onChange={(e) => state.update('mathSandboxUrl', e.target.value)}
          />
        ) : (
          <input
            type="number"
            aria-label={field.label}
            min={field.min}
            max={field.max}
            step={field.step}
            className={fieldControlClass}
            value={state.form[field.key]}
            disabled={state.busy}
            onChange={(e) => state.update(field.key, Number(e.target.value))}
          />
        )
      },
      meta: { className: 'w-1/3' },
    },
    {
      id: 'range',
      header: 'Khoảng cho phép',
      cell: ({ row }) => <span className="text-text-secondary">{row.original.range}</span>,
    },
  ]

  return (
    <Card className="flex flex-col gap-5">
      <h2 className="text-lg font-semibold text-text-primary">Thông số soạn đề</h2>
      <p className="text-sm text-text-secondary">
        Nguồn: {state.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
      </p>
      {state.loading ? (
        <div className="flex flex-col gap-2">
          {composeFields.map((field) => (
            <Skeleton key={field.key} className="h-12" />
          ))}
        </div>
      ) : (
        <>
          {state.error && <Notice tone="danger">{state.error}</Notice>}
          {state.message && <Notice>{state.message}</Notice>}
          <DataTable columns={columns} data={composeFields} getRowKey={(field) => field.key} />
          <div className="flex flex-wrap gap-3">
            <Button disabled={state.busy} onClick={() => void state.save()}>
              Lưu thông số
            </Button>
          </div>
        </>
      )}
    </Card>
  )
}
