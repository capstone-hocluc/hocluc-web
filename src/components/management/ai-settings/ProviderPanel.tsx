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
      className="flex flex-col gap-5 border-t border-card-border bg-background-gray-secondary/40 p-5"
    >
      {provider.status && <ProviderUsage status={provider.status} />}
      <ProviderDetails state={state} />
    </section>
  )
}
