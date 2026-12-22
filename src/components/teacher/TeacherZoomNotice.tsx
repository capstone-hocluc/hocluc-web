import Button from '../console/button'
import Notice from '../console/notice'
import type { TeacherZoomAccount } from '../../services/liveClassService'

interface TeacherZoomNoticeProps {
  zoom: TeacherZoomAccount | null
  onNavigate: (page: string) => void
}

/**
 * Speaks only when the teacher's classes depend on a Zoom account that is not working. Where HocLuc has rooms of its
 * own, the teacher's Zoom matters only once they chose it for their classes.
 */
export default function TeacherZoomNotice({ zoom, onNavigate }: TeacherZoomNoticeProps) {
  if (!zoom) return null
  const ownRooms = Boolean(zoom.videoSdk)
  if (ownRooms && !zoom.useForClasses) return null
  if (zoom.connected) return null

  const expired = zoom.status === 'ERROR' || zoom.status === 'REVOKED'
  return (
    <Notice tone={expired ? 'danger' : 'warning'}>
      <span className="flex-1">
        {expired ? 'Kết nối Zoom đã hết hạn hoặc bị thu hồi.' : 'Chưa kết nối tài khoản Zoom để mở lớp.'}
      </span>
      <Button size="sm" appearance="outline" onClick={() => onNavigate('schedule')}>
        Kết nối tại Lịch dạy
      </Button>
    </Notice>
  )
}
