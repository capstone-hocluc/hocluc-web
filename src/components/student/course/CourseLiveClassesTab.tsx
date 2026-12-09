import { useState } from 'react'
import ResourceState from '../common/ResourceState'
import MascotState from '../../common/MascotState'
import Skeleton from '../../ui/Skeleton'
import Button from '../../ui/Button'
import { Tabs, TabsList, TabsTrigger } from '../../ui/Tabs'
import { ChevronLeft, ChevronRight, RefreshCw } from '../../console/icons'
import { usePageResource } from '../../../hooks/usePageResource'
import { getCourseLiveClasses } from '../../../services/courseService'
import CourseLiveClassCard from './CourseLiveClassCard'
import CourseLivePhasePicker, { UNPHASED_LIVE_CLASSES } from './CourseLivePhasePicker'
import styles from './CourseStudyAppearance.module.css'
import cardStyles from './CourseExams.module.css'

type LiveView = 'all' | 'upcoming' | 'past'
const PAGE_SIZE = 6

function queryValue(name: string) {
  return new URLSearchParams(window.location.search).get(name)
}

function CourseLiveClassesTab({ courseId }: { courseId: string }) {
  const [view, setView] = useState<LiveView>(() => {
    const value = queryValue('liveView')
    return value === 'upcoming' || value === 'past' ? value : 'all'
  })
  const [page, setPage] = useState(() => {
    const value = Number(queryValue('livePage'))
    return Number.isSafeInteger(value) && value > 0 ? value : 1
  })
  const [phaseParam, setPhaseParam] = useState<string | null>(() => queryValue('livePhase'))
  const { data, status, errorMessage, reload, reloadInBackground } = usePageResource(
    () => getCourseLiveClasses(courseId),
    [courseId]
  )

  const upcoming = [...new Map((data?.upcoming ?? []).map((item) => [item.id, item])).values()]
  const knownIds = new Set([...upcoming, ...(data?.past ?? [])].map((item) => item.id))
  if (data?.next && !knownIds.has(data.next.id)) upcoming.unshift(data.next)
  const upcomingIds = new Set(upcoming.map((item) => item.id))
  const past = [
    ...new Map((data?.past ?? []).filter((item) => !upcomingIds.has(item.id)).map((item) => [item.id, item])).values(),
  ]
  const all = [
    ...upcoming.map((item) => ({ item, past: false })),
    ...past.map((item) => ({ item, past: true })),
  ]

  const phases = data?.phases ?? []
  const hasUnphased = all.some(({ item }) => item.phaseId == null)
  const isKnownPhase = (value: string) =>
    phases.some((phase) => phase.id === value) || (value === UNPHASED_LIVE_CLASSES && hasUnphased)
  const defaultPhase =
    [data?.currentPhaseId, phases[0]?.id, hasUnphased ? UNPHASED_LIVE_CLASSES : null].find(
      (value) => value != null && isKnownPhase(value)
    ) ?? UNPHASED_LIVE_CLASSES
  const phase = phaseParam != null && isKnownPhase(phaseParam) ? phaseParam : defaultPhase

  const inPhase = all.filter(({ item }) =>
    phase === UNPHASED_LIVE_CLASSES ? item.phaseId == null : item.phaseId === phase
  )
  const upcomingCount = inPhase.filter((entry) => !entry.past).length
  const pastCount = inPhase.filter((entry) => entry.past).length
  const filtered = inPhase.filter((entry) =>
    view === 'all' || (view === 'past' ? entry.past : !entry.past)
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pages)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const updateQuery = (next: { view?: LiveView; page?: number; phase?: string }) => {
    const nextView = next.view ?? view
    const nextPage = next.page ?? 1
    const nextPhase = next.phase ?? phase
    setView(nextView)
    setPage(nextPage)
    setPhaseParam(nextPhase)
    const search = new URLSearchParams(window.location.search)
    if (nextView === 'all') search.delete('liveView')
    else search.set('liveView', nextView)
    if (nextPage === 1) search.delete('livePage')
    else search.set('livePage', String(nextPage))
    if (nextPhase === defaultPhase) search.delete('livePhase')
    else search.set('livePhase', nextPhase)
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${search.size ? `?${search}` : ''}${window.location.hash}`
    )
  }

  if (status !== 'ready' || !data) {
    return (
      <ResourceState
        imageSrc="/mascot/03.png"
        status={status}
        errorMessage={errorMessage}
        onRetry={reload}
        loading={
          <div className="flex flex-col gap-4">
            <Skeleton className="h-12 w-[320px] max-w-full rounded-[14px]" />
            <div className={cardStyles.grid} aria-label="Đang tải lịch học trực tuyến">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-64 rounded-2xl" />
              ))}
            </div>
          </div>
        }
        forbidden={{
          title: 'Bạn chưa có quyền tham gia lớp học của khóa này',
          message: 'Quyền xem nội dung khóa học có thể khác với quyền tham gia lớp trực tuyến.',
        }}
        notFound={{ title: 'Không tìm thấy lịch học của khóa này' }}
        error={{ title: 'Không thể tải lịch học trực tuyến' }}
      />
    )
  }

  return (
    <section aria-label="Lịch học trực tuyến của khóa học">
      <div className="mb-4">
        <CourseLivePhasePicker
          phases={phases}
          hasUnphased={hasUnphased}
          value={phase}
          onChange={(value) => updateQuery({ phase: value })}
        />
      </div>

      <div className={cardStyles.toolbar}>
        <Tabs value={view} onValueChange={(value) => updateQuery({ view: value as LiveView })}>
          <TabsList data-pill-tabs="" aria-label="Lọc lớp học trực tuyến" className={cardStyles.filters}>
            <TabsTrigger value="all">
              Tất cả <span>{inPhase.length}</span>
            </TabsTrigger>
            <TabsTrigger value="upcoming">
              Sắp tới <span>{upcomingCount}</span>
            </TabsTrigger>
            <TabsTrigger value="past">
              Đã qua <span>{pastCount}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-secondary" aria-live="polite">
            {filtered.length} buổi học
          </span>
          <Button
            appearance="outline"
            size="icon"
            aria-label="Tải lại lịch học trực tuyến"
            onClick={reloadInBackground}
          >
            <RefreshCw size={16} />
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <MascotState
          imageSrc="/mascot/03.png"
          className={styles.emptyState}
          title={
            all.length === 0
              ? 'Chưa có lịch học trực tuyến'
              : inPhase.length === 0
                ? 'Giai đoạn này chưa có buổi học trực tuyến'
                : view === 'past'
                  ? 'Chưa có buổi học đã qua'
                  : 'Chưa có buổi học sắp tới'
          }
          message={
            all.length === 0
              ? 'Khóa học này hiện chưa có buổi học trực tuyến nào.'
              : 'Bạn có thể chọn giai đoạn hoặc tab khác để xem các buổi học còn lại.'
          }
        />
      ) : (
        <div role="list" aria-label="Danh sách lớp học trực tuyến" className={cardStyles.grid}>
          {visible.map(({ item, past: isPast }) => (
            <CourseLiveClassCard
              key={item.id}
              item={item}
              past={isPast}
              next={data.next?.id === item.id}
              onChanged={reloadInBackground}
            />
          ))}
        </div>
      )}

      {pages > 1 && (
        <nav className={cardStyles.pagination} aria-label="Phân trang lớp học trực tuyến">
          <span aria-live="polite">
            Trang {currentPage}/{pages}
          </span>
          <Button
            appearance="outline"
            size="icon"
            aria-label="Trang lớp học trước"
            disabled={currentPage === 1}
            onClick={() => updateQuery({ page: currentPage - 1 })}
          >
            <ChevronLeft size={18} />
          </Button>
          <Button
            appearance="outline"
            size="icon"
            aria-label="Trang lớp học sau"
            disabled={currentPage === pages}
            onClick={() => updateQuery({ page: currentPage + 1 })}
          >
            <ChevronRight size={18} />
          </Button>
        </nav>
      )}
    </section>
  )
}

export default CourseLiveClassesTab
