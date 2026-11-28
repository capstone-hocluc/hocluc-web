import DataTable from '../../console/data-table'
import type { useAiSettings } from '../../../hooks/useAiSettings'
import { providerColumns } from './providerColumns'
import ProviderPanel from './ProviderPanel'
import SettingsTableFrame from './SettingsTableFrame'
import { providerRows } from './providerStatus'

type AiSettingsState = ReturnType<typeof useAiSettings>

/** Every provider in one table, in use first; a provider whose latest call failed is tinted red. */
export default function ProviderTable({
  state,
  onDisable,
}: {
  state: AiSettingsState
  onDisable: () => void
}) {
  const columns = providerColumns({
    expanded: state.expanded,
    busy: state.busy,
    onToggle: (provider) => state.toggleDetails(state.expanded === provider ? null : provider),
    onSwitch: (provider, on) => (on ? void state.enable(provider) : onDisable()),
  })
  return (
    <SettingsTableFrame>
      <DataTable
        columns={columns}
        data={providerRows(state.active, state.statuses)}
        getRowKey={(row) => row.id}
        renderExpanded={(row) =>
          state.expanded === row.id ? <ProviderPanel provider={row} state={state} /> : null
        }
        getRowClassName={(row) =>
          row.status?.health === 'ERROR'
            ? 'bg-danger-soft'
            : state.expanded === row.id
              ? 'bg-background-gray-primary'
              : undefined
        }
      />
    </SettingsTableFrame>
  )
}
