import { useScheduleResource } from '../../../../hooks/useScheduleResource'
import { streakAdminService } from '../../../../services/streakAdminService'
import ScheduleResourceState from '../../../console/schedule/schedule-resource-state'
import StreakRulesPanel from './StreakRulesPanel'
import StreakSkeleton from './StreakSkeleton'
import StreakStatsPanel from './StreakStatsPanel'

/** Learning streaks: how students keep them today, and the rules that reward them. */
export default function StreakTab({ canEdit }: { canEdit: boolean }) {
  const resource = useScheduleResource('admin-streak', async () => {
    const [stats, rules] = await Promise.all([streakAdminService.stats(), streakAdminService.rules()])
    return { stats, rules }
  })
  const { data, replace } = resource

  if (resource.status === 'loading') return <StreakSkeleton />
  return (
    <ScheduleResourceState status={resource.status} errorMessage={resource.errorMessage} onRetry={resource.reload}>
      {data && (
        <div className="flex flex-col gap-4">
          <StreakStatsPanel stats={data.stats} />
          <StreakRulesPanel
            rules={data.rules}
            canEdit={canEdit}
            onSaved={(rules) => replace({ ...data, rules })}
          />
        </div>
      )}
    </ScheduleResourceState>
  )
}
