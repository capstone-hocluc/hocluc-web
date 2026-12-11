import PageHeading from '../../console/page-heading'
import {
  ConsoleTabs,
  ConsoleTabsContent,
  ConsoleTabsList,
  ConsoleTabsTrigger,
} from '../../console/tabs'
import AiProviderSection from './AiProviderSection'
import JevSettingsSection from './JevSettingsSection'
import ComposeSettingsSection from './ComposeSettingsSection'

export default function AiSettingsScreen() {
  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Cấu hình AI" />
      <ConsoleTabs defaultValue="system">
        <ConsoleTabsList aria-label="Cấu hình AI">
          <ConsoleTabsTrigger value="system">AI hệ thống</ConsoleTabsTrigger>
          <ConsoleTabsTrigger value="compose">Soạn đề</ConsoleTabsTrigger>
          <ConsoleTabsTrigger value="labelling">Thêm nhãn</ConsoleTabsTrigger>
        </ConsoleTabsList>
        <ConsoleTabsContent value="system">
          <AiProviderSection />
        </ConsoleTabsContent>
        <ConsoleTabsContent value="compose">
          <ComposeSettingsSection />
        </ConsoleTabsContent>
        <ConsoleTabsContent value="labelling">
          <JevSettingsSection />
        </ConsoleTabsContent>
      </ConsoleTabs>
    </section>
  )
}
