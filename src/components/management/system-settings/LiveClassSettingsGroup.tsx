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
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-medium text-text-primary">{group.title}</h2>
      <SettingsTableFrame>
        <DataTable columns={liveClassColumns(settings)} data={group.fields} getRowKey={(f) => f.key} />
      </SettingsTableFrame>
    </section>
  )
}
