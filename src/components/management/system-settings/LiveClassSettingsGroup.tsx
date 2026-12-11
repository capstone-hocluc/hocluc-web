import SettingsSearch from './SettingsSearch'
import { matchesSettingsSearch } from './settingsSearchMatch'
import { useMemo, useState } from 'react'
import useStableSettings from './useStableSettings'
import DataTable from '../../console/data-table'
import SettingsTableFrame from '../ai-settings/SettingsTableFrame'
import type { useLiveClassSettings } from '../../../hooks/useLiveClassSettings'
import { liveClassColumns } from './liveClassColumns'
import type { LiveClassFieldGroup } from './liveClassFields'

interface Props {
  group: LiveClassFieldGroup
  settings: ReturnType<typeof useLiveClassSettings>
}

export default function LiveClassSettingsGroup({ group, settings }: Props) {
  const [query, setQuery] = useState('')
  const stable = useStableSettings(settings)
  const columns = useMemo(() => liveClassColumns(stable), [stable])
  return (
    <div className="flex flex-col gap-4">
    <SettingsSearch value={query} onChange={setQuery} />
    <SettingsTableFrame>
      <DataTable
        columns={columns}
        data={group.fields.filter((field) => matchesSettingsSearch(field.label + ' ' + (field.hint ?? ''), query))}
        emptyMessage="Không tìm thấy cấu hình."
        getRowKey={(f) => f.key}
      />
    </SettingsTableFrame>
    </div>
  )
}
