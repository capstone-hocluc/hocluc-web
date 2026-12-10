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
  return (
    <SettingsTableFrame>
      <DataTable
        columns={liveClassColumns(settings)}
        data={group.fields}
        getRowKey={(f) => f.key}
      />
    </SettingsTableFrame>
  )
}
