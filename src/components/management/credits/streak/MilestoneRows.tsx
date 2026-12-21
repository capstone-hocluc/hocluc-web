import { CREDIT_UNIT } from '../../../../lib/credits'
import Button from '../../../console/button'
import { fieldControlClass } from '../../../console/form-field'
import { IconAction } from '../../../console/icon-action'
import { Plus, Trash2 } from '../../../console/icons'
import { emptyMilestone, type MilestoneRow } from './streak-rules-draft'

/** The streak milestones as rows of "day → Stars", added and removed one by one. */
export default function MilestoneRows({
  rows,
  disabled,
  onChange,
}: {
  rows: MilestoneRow[]
  disabled: boolean
  onChange: (rows: MilestoneRow[]) => void
}) {
  const update = (key: number, change: Partial<MilestoneRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...change } : row)))

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[1fr_1fr_2.5rem] gap-3 text-sm font-medium text-text-secondary">
        <span>Đạt chuỗi (ngày)</span>
        <span>Thưởng ({CREDIT_UNIT})</span>
      </div>
      {rows.length === 0 && <p className="text-sm text-text-tertiary">Chưa có mốc thưởng.</p>}
      {rows.map((row) => (
        <div key={row.key} className="grid grid-cols-[1fr_1fr_2.5rem] items-center gap-3">
          <input
            type="number"
            aria-label="Đạt chuỗi (ngày)"
            value={row.days}
            min={1}
            max={3650}
            disabled={disabled}
            onChange={(e) => update(row.key, { days: e.target.value })}
            className={fieldControlClass}
            placeholder="Ví dụ: 7"
          />
          <input
            type="number"
            aria-label={`Thưởng (${CREDIT_UNIT})`}
            value={row.stars}
            min={0}
            disabled={disabled}
            onChange={(e) => update(row.key, { stars: e.target.value })}
            className={fieldControlClass}
            placeholder="Ví dụ: 5"
          />
          {!disabled && (
            <IconAction label="Xóa mốc" icon={Trash2} onClick={() => onChange(rows.filter((r) => r.key !== row.key))} />
          )}
        </div>
      ))}
      {!disabled && (
        <Button appearance="outline" size="sm" type="button" className="w-fit" onClick={() => onChange([...rows, emptyMilestone()])}>
          <Plus size={16} />
          Thêm mốc
        </Button>
      )}
    </div>
  )
}
