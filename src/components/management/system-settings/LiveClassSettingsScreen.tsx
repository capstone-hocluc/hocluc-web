import Button from '../../console/button'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
import {
  ConsoleTabs,
  ConsoleTabsContent,
  ConsoleTabsList,
  ConsoleTabsTrigger,
} from '../../console/tabs'
import { useLiveClassSettings } from '../../../hooks/useLiveClassSettings'
import { liveClassFieldGroups } from './liveClassFields'
import LiveClassSettingsGroup from './LiveClassSettingsGroup'
import LiveClassSettingsSkeleton from './LiveClassSettingsSkeleton'

export default function LiveClassSettingsScreen() {
  const s = useLiveClassSettings()

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Lớp trực tuyến" />
      {s.loading ? (
        <LiveClassSettingsSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          <ConsoleTabs defaultValue={liveClassFieldGroups[0].title}>
            <ConsoleTabsList aria-label="Cấu hình lớp trực tuyến">
              {liveClassFieldGroups.map((group) => (
                <ConsoleTabsTrigger key={group.title} value={group.title}>
                  {group.title}
                </ConsoleTabsTrigger>
              ))}
            </ConsoleTabsList>
            {liveClassFieldGroups.map((group) => (
              <ConsoleTabsContent key={group.title} value={group.title} className="pt-4">
                <LiveClassSettingsGroup group={group} settings={s} />
              </ConsoleTabsContent>
            ))}
          </ConsoleTabs>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-text-tertiary">
              Nguồn: {s.settings?.source === 'database' ? 'Đã lưu' : 'Môi trường'}
            </span>
            <Button className="ml-auto" disabled={s.busy} onClick={() => void s.save()}>
              Lưu
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
