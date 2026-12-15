import type { useAiSettings } from '../../../hooks/useAiSettings'
import ProviderDetails from './ProviderDetails'
import ProviderUsage from './ProviderUsage'
import type { ProviderRow } from './providerStatus'

type AiSettingsState = ReturnType<typeof useAiSettings>

/** The open provider's usage and connection settings, right under its row. */
export default function ProviderPanel({
  provider,
  state,
}: {
  provider: ProviderRow
  state: AiSettingsState
}) {
  return (
    <section
      aria-label={provider.label}
      className="flex flex-col gap-4 border-t border-card-border bg-background-gray-secondary/40 px-5 py-4"
    >
      {/* Nothing to show for a provider that has never been called. */}
      {provider.status &&
        (provider.status.month.calls > 0 || provider.status.health !== 'UNKNOWN') && (
          <ProviderUsage status={provider.status} refreshStatus={state.refreshStatus} />
        )}
      <ProviderDetails state={state} />
    </section>
  )
}
