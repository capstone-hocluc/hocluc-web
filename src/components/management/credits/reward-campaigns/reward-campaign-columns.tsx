import type { ColumnDef } from '@tanstack/react-table'
import type { RewardCampaign } from '../../../../services/rewardCampaignService'
import { CreditAmount, CreditIcon } from '../../../credits/CreditIcon'
import Status from '../../../console/status'
import Switch from '../../../console/switch'
import { IconAction, RowActions } from '../../../console/icon-action'
import { Pencil } from '../../../console/icons'
import { formatDateTime } from '../../crud/crud-format'
import { TRIGGER_LABELS, campaignState, rewardLimit, rewardRule } from './reward-campaign-labels'

interface Actions {
  canEdit: boolean
  /** The campaign whose switch is being saved, so its switch waits. */
  togglingId: string | null
  onEdit: (campaign: RewardCampaign) => void
  onToggle: (campaign: RewardCampaign, active: boolean) => void
}

function period(campaign: RewardCampaign) {
  if (!campaign.startsAt && !campaign.endsAt) return 'Không giới hạn'
  return `${campaign.startsAt ? formatDateTime(campaign.startsAt) : 'Ngay khi bật'} → ${
    campaign.endsAt ? formatDateTime(campaign.endsAt) : 'Không hạn'
  }`
}

export function rewardCampaignColumns({ canEdit, togglingId, onEdit, onToggle }: Actions): ColumnDef<RewardCampaign>[] {
  return [
    {
      id: 'name',
      header: 'Chương trình',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="min-w-36">
          <strong className="block font-semibold text-text-primary">{row.original.name}</strong>
          <span className="mt-1 block text-sm text-text-secondary">{TRIGGER_LABELS[row.original.trigger]}</span>
        </div>
      ),
    },
    {
      id: 'reward',
      header: 'Thưởng',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="min-w-36">
          <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
            <CreditIcon size={16} />
            {rewardRule(row.original)}
          </span>
          <span className="mt-1 block text-sm text-text-secondary">
            {rewardLimit(row.original)} · dùng {row.original.validDays} ngày
          </span>
        </div>
      ),
    },
    {
      id: 'period',
      header: 'Thời gian',
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm">{period(row.original)}</span>,
    },
    {
      id: 'granted',
      header: 'Đã phát',
      enableSorting: false,
      cell: ({ row }) => (
        <div>
          <CreditAmount value={row.original.grantedTotal} />
          <span className="mt-1 block text-sm text-text-secondary">
            {row.original.grantedCount} lượt
            {row.original.budget !== null ? ` · ngân sách ${row.original.budget}` : ''}
          </span>
        </div>
      ),
    },
    {
      id: 'state',
      header: 'Trạng thái',
      enableSorting: false,
      cell: ({ row }) => {
        const state = campaignState(row.original)
        return <Status tone={state.tone}>{state.label}</Status>
      },
    },
    ...(canEdit
      ? [
          {
            id: 'actions',
            header: 'Thao tác',
            enableSorting: false,
            meta: { className: 'w-28 text-right' },
            cell: ({ row }) => (
              <RowActions>
                <Switch
                  aria-label={row.original.active ? `Tắt ${row.original.name}` : `Bật ${row.original.name}`}
                  checked={row.original.active}
                  disabled={togglingId === row.original.id}
                  onCheckedChange={(active) => onToggle(row.original, active)}
                />
                <IconAction label="Sửa" icon={Pencil} onClick={() => onEdit(row.original)} />
              </RowActions>
            ),
          } satisfies ColumnDef<RewardCampaign>,
        ]
      : []),
  ]
}
