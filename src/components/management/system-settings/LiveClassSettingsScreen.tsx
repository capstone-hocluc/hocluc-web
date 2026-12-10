import Button from '../../console/button'
import Notice from '../../console/notice'
import PageHeading from '../../console/page-heading'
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
        <div className="flex flex-col gap-6">
          {s.error && <Notice tone="danger">{s.error}</Notice>}
          {s.message && <Notice>{s.message}</Notice>}
          {liveClassFieldGroups.map((group) => (
            <LiveClassSettingsGroup key={group.title} group={group} settings={s} />
          ))}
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
