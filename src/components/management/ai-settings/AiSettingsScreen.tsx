import PageHeading from '../../console/page-heading'
import {
  ConsoleTabs,
  ConsoleTabsContent,
  ConsoleTabsList,
  ConsoleTabsTrigger,
} from '../../console/tabs'
import AiProviderSection from './AiProviderSection'
import JevSettingsCard from './JevSettingsCard'
import ComposeSettingsCard from './ComposeSettingsCard'

export default function AiSettingsScreen() {
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Cấu hình AI" />
      <ConsoleTabs defaultValue="system">
        <ConsoleTabsList aria-label="Cấu hình AI">
          <ConsoleTabsTrigger value="system">AI hệ thống</ConsoleTabsTrigger>
          <ConsoleTabsTrigger value="compose">Soạn đề</ConsoleTabsTrigger>
          <ConsoleTabsTrigger value="labelling">Gán nhãn</ConsoleTabsTrigger>
        </ConsoleTabsList>
        <ConsoleTabsContent value="system">
          <p className="text-sm text-text-secondary">Soạn đề, đọc đề, giải và trợ lý</p>
          <AiProviderSection />
        </ConsoleTabsContent>
        <ConsoleTabsContent value="compose">
          <ComposeSettingsCard />
        </ConsoleTabsContent>
        <ConsoleTabsContent value="labelling">
          <JevSettingsCard />
        </ConsoleTabsContent>
      </ConsoleTabs>
    </section>
  )
}
