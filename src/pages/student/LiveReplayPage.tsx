import MascotState from '../../components/common/MascotState'
import ResourceState from '../../components/student/common/ResourceState'
import StudentPageContainer from '../../components/student/layout/StudentPageContainer'
import LiveReplayPlayer from '../../components/student/live/replay/LiveReplayPlayer'
import LiveReplaySkeleton from '../../components/student/live/replay/LiveReplaySkeleton'
import { useLiveReplay } from '../../components/student/live/replay/useLiveReplay'
import { startLabel } from '../../components/student/schedule/classPresentation'
import Button from '../../components/ui/Button'
import { ChevronLeft } from '../../components/console/icons'

interface Props {
  liveClassId: string
  onBack: () => void
}

/** A live class's recording played in the page, laid out like a video lesson. */
export default function LiveReplayPage({ liveClassId, onBack }: Props) {
  const { data, status, errorMessage, reload } = useLiveReplay(liveClassId)
  const liveClass = data?.liveClass
  const teacher = liveClass?.instructorName || liveClass?.teacherName

  return (
    <StudentPageContainer className="flex flex-col gap-4 pb-8">
      <Button size="sm" appearance="ghost" className="w-fit" onClick={onBack}><ChevronLeft size={18} />Quay lại</Button>
      <ResourceState
        imageSrc="/mascot/03.png"
        status={status}
        errorMessage={errorMessage}
        onRetry={reload}
        loading={<LiveReplaySkeleton />}
        forbidden={{ title: 'Chưa thể xem bản ghi', message: 'Bạn chưa có quyền xem bản ghi của buổi học này.' }}
        notFound={{ title: 'Không tìm thấy buổi học', message: 'Buổi học này không tồn tại hoặc đã bị gỡ.' }}
        error={{ title: 'Không tải được bản ghi' }}
      />
      {status === 'ready' && data && liveClass && <>
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-text-heading wrap-anywhere">{liveClass.title}</h1>
          <p className="text-sm text-text-secondary">
            {[teacher, liveClass.subjectName, startLabel(liveClass.startTime)].filter(Boolean).join(' · ')}
          </p>
        </header>
        {data.ready.length
          ? <LiveReplayPlayer liveClassId={liveClassId} title={liveClass.title} recordings={data.ready} />
          : <MascotState imageSrc="/mascot/03.png"
              title={data.processing ? 'Bản ghi đang được xử lý' : 'Buổi học chưa có bản ghi'}
              message={data.processing ? 'Bạn quay lại sau ít phút nhé.' : 'Buổi học này không có bản ghi để xem lại.'} />}
        {liveClass.description && <p className="whitespace-pre-line text-sm text-text-body">{liveClass.description}</p>}
      </>}
    </StudentPageContainer>
  )
}
