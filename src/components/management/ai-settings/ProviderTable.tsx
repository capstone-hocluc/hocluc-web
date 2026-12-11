import { useState } from 'react'
import SettingsSearch from '../system-settings/SettingsSearch'
import { matchesSettingsSearch } from '../system-settings/settingsSearchMatch'
import Button from '../../console/button'
import DataTable from '../../console/data-table'
import { Plus } from '../../console/icons'
import type { useAiSettings } from '../../../hooks/useAiSettings'
import { providerColumns } from './providerColumns'
import ProviderPanel from './ProviderPanel'
import SettingsTableFrame from './SettingsTableFrame'
import { providerRows } from './providerStatus'

type AiSettingsState = ReturnType<typeof useAiSettings>

/**
 * Every provider in one table, in use first; a provider whose latest call failed is tinted red. The last line
 * adds another OpenAI-compatible provider beside the ones already there.
 */
export default function ProviderTable({
  state,
  onDisable,
}: {
  state: AiSettingsState
  onDisable: () => void
}) {
  const [query, setQuery] = useState('')
  const columns = providerColumns({
    expanded: state.expanded,
    busy: state.busy,
    onToggle: (provider) => state.toggleDetails(state.expanded === provider ? null : provider),
    onSwitch: (provider, on) => (on ? void state.enable(provider) : onDisable()),
  })
  return (
    <div className="flex flex-col gap-4">
    <SettingsSearch value={query} onChange={setQuery} />
    <SettingsTableFrame>
      <DataTable
        columns={columns}
        data={providerRows(state.active, state.statuses, state.draft).filter((row) => matchesSettingsSearch(row.label, query))}
        emptyMessage="Không tìm thấy nhà cung cấp."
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
      <div className="border-t border-card-border px-4 py-2.5">
        <Button appearance="ghost" size="sm" disabled={state.busy} onClick={state.addCompatible}>
          <Plus size={16} aria-hidden="true" />
          Thêm OpenAI-compatible
        </Button>
      </div>
    </SettingsTableFrame>
    </div>
  )
}