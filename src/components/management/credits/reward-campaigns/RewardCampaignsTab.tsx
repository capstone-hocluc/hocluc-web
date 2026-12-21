import { useMemo, useState } from 'react'
import { useScheduleResource } from '../../../../hooks/useScheduleResource'
import { rewardCampaignService, type RewardCampaign } from '../../../../services/rewardCampaignService'
import Button from '../../../console/button'
import DataTable from '../../../console/data-table'
import Notice from '../../../console/notice'
import ScheduleResourceState from '../../../console/schedule/schedule-resource-state'
import { Plus } from '../../../console/icons'
import { crudError } from '../../crud/crud-errors'
import RewardCampaignDialog from './RewardCampaignDialog'
import { rewardCampaignColumns } from './reward-campaign-columns'

/** Reward campaigns: Stars granted when a student signs up or pays. Managers and administrators change them. */
export default function RewardCampaignsTab({ canEdit }: { canEdit: boolean }) {
  const resource = useScheduleResource('admin-reward-campaigns', () => rewardCampaignService.list())
  const [editing, setEditing] = useState<RewardCampaign | 'new' | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { reload, replace, data } = resource

  const columns = useMemo(
    () =>
      rewardCampaignColumns({
        canEdit,
        togglingId,
        onEdit: setEditing,
        onToggle: async (campaign, active) => {
          setTogglingId(campaign.id)
          setError(null)
          try {
            const updated = await rewardCampaignService.setActive(campaign.id, active)
            // Swap the row in place, so the table does not flash back to its skeleton.
            replace((data ?? []).map((row) => (row.id === updated.id ? updated : row)))
          } catch (e) {
            setError(crudError(e))
          } finally {
            setTogglingId(null)
          }
        },
      }),
    [canEdit, togglingId, replace, data]
  )

  return (
    <section className="flex flex-col gap-3">
      {canEdit && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setEditing('new')}>
            <Plus size={16} />
            Thêm chương trình
          </Button>
        </div>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="overflow-hidden rounded-xl border border-card-border bg-card-background">
        <ScheduleResourceState skeleton="table" inset status={resource.status} errorMessage={resource.errorMessage} onRetry={reload}>
          <DataTable
            columns={columns}
            data={resource.data ?? []}
            getRowKey={(campaign) => campaign.id}
            emptyMessage="Chưa có chương trình thưởng nào."
          />
        </ScheduleResourceState>
      </div>
      {editing && (
        <RewardCampaignDialog
          campaign={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
    </section>
  )
}
