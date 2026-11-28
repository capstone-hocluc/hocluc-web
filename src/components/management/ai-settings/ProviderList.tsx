import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../../ui/Accordion'
import Status from '../../console/status'
import Switch from '../../console/switch'
import type { AiProvider } from '../../../services/aiSettingsService'
import type { useAiSettings } from '../../../hooks/useAiSettings'
import { providers } from './providers'
import ProviderDetails from './ProviderDetails'

type AiSettingsState = ReturnType<typeof useAiSettings>

export default function ProviderList({
  state,
  onDisable,
}: {
  state: AiSettingsState
  onDisable: () => void
}) {
  return (
    <Accordion
      type="single"
      collapsible
      value={state.expanded ?? ''}
      onValueChange={(value) => state.toggleDetails((value || null) as AiProvider | null)}
      className="divide-y divide-card-border overflow-hidden rounded-xl border border-card-border bg-card-background"
    >
      {providers.map((provider) => {
        const inUse = state.active === provider.id
        return (
          <AccordionItem key={provider.id} value={provider.id}>
            <div className="flex items-center gap-4 px-4 py-3">
              <AccordionTrigger className="min-w-0 flex-1 rounded-lg">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white p-1.5">
                  <img src={provider.logo} alt="" className="size-full object-contain" />
                </span>
                <span className="min-w-0 truncate text-sm font-semibold text-text-primary">
                  {provider.label}
                </span>
                {inUse && <Status tone="success">Đang dùng</Status>}
              </AccordionTrigger>
              <Switch
                className="ml-auto"
                checked={inUse}
                disabled={state.busy}
                aria-label={`Dùng ${provider.label}`}
                onCheckedChange={(on) => (on ? void state.enable(provider.id) : onDisable())}
              />
            </div>
            <AccordionContent className="border-t border-card-border bg-background-gray-secondary/40 p-5">
              {state.expanded === provider.id && <ProviderDetails state={state} />}
            </AccordionContent>
          </AccordionItem>
        )
      })}
    </Accordion>
  )
}
