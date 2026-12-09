import Button from '../console/button'
import Notice from '../console/notice'
import Panel from '../console/panel'
import Status from '../console/status'
import Switch from '../console/switch'
import { Skeleton } from '../tailgrids/core/skeleton'
import type { TeacherZoomAccount } from '../../services/liveClassService'

interface Props {
  zoomAccount?: TeacherZoomAccount | null
  loading: boolean
  busy: boolean
  onConnect: () => void
  onDisconnect: () => void
  onUseForClasses: (use: boolean) => void
}

/**
 * The teacher's Zoom. Where HocLuc has rooms of its own, classes open there and the teacher's Zoom is an option
 * they switch on; otherwise every class needs it.
 */
export default function TeacherZoomCard({ zoomAccount, loading, busy, onConnect, onDisconnect, onUseForClasses }: Props) {
  const connected = Boolean(zoomAccount?.connected)
  const needsReconnect = !connected && (zoomAccount?.status === 'ERROR' || zoomAccount?.status === 'REVOKED')
  const ownRooms = Boolean(zoomAccount?.videoSdk)
  const usesZoom = !ownRooms || Boolean(zoomAccount?.useForClasses)
  const planLabel =
    zoomAccount?.planType === 'BASIC'
      ? 'Gói miễn phí (tối đa 40 phút/buổi)'
      : zoomAccount?.planType === 'LICENSED'
        ? 'Gói trả phí'
        : null

  return (
    <div id="teacher-zoom-card" className="w-full">
      <Panel
        title={ownRooms ? 'Phòng dạy' : 'Tài khoản Zoom'}
        action={
          loading ? (
            <Skeleton className="h-7 w-24 rounded-lg" />
          ) : ownRooms ? (
            <Status tone="success">{connected && usesZoom ? 'Zoom riêng' : 'Phòng HocLuc'}</Status>
          ) : connected ? (
            <Status tone="success">Đã kết nối</Status>
          ) : needsReconnect ? (
            <Status tone="danger">Cần kết nối lại</Status>
          ) : (
            <Status tone="warning">Chưa kết nối</Status>
          )
        }
      >
        {loading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Đang tải tài khoản Zoom">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {connected ? (
              <>
                <div className="flex flex-col gap-1 text-sm">
                  <strong className="font-medium break-all text-text-primary">
                    {zoomAccount?.zoomEmail || 'Tài khoản Zoom cá nhân'}
                  </strong>
                  {planLabel && <span className="text-text-tertiary">{planLabel}</span>}
                </div>
                {ownRooms && (
                  <label className="flex items-center justify-between gap-3 text-sm text-text-primary">
                    <span className="flex flex-col">
                      Dạy bằng Zoom riêng
                      <span className="text-text-tertiary">Áp dụng cho buổi học xếp sau.</span>
                    </span>
                    <Switch checked={usesZoom} disabled={busy} onCheckedChange={onUseForClasses} />
                  </label>
                )}
                {usesZoom && zoomAccount?.planType === 'BASIC' && (
                  <Notice tone="warning">Buổi học dài hơn 40 phút trên Zoom miễn phí sẽ tự ngắt sau 40 phút.</Notice>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button appearance="outline" className="flex-1" disabled={busy} onClick={onConnect}>
                    Đổi tài khoản
                  </Button>
                  <Button variant="danger" appearance="outline" disabled={busy} onClick={onDisconnect}>
                    Ngắt kết nối
                  </Button>
                </div>
              </>
            ) : (
              <>
                {/* With rooms of its own, an expired Zoom only means the teacher's option is off, not a problem to fix. */}
                {ownRooms && <p className="text-sm text-text-secondary">Buổi học mở trong phòng của HocLuc, không cần Zoom.</p>}
                {needsReconnect && !ownRooms && <p className="text-sm text-text-tertiary">Kết nối Zoom đã hết hạn hoặc bị thu hồi.</p>}
                <Button className="w-full" appearance={ownRooms ? 'outline' : undefined} disabled={busy} onClick={onConnect}>
                  {busy ? 'Đang chuyển tới Zoom…' : ownRooms ? 'Kết nối Zoom riêng' : needsReconnect ? 'Kết nối lại Zoom' : 'Kết nối Zoom'}
                </Button>
              </>
            )}
            {zoomAccount && !zoomAccount.zoomEnabled && !ownRooms && (
              <p className="text-xs text-text-tertiary">Chế độ thử nghiệm: đang tạo phòng Zoom mô phỏng.</p>
            )}
          </div>
        )}
      </Panel>
    </div>
  )
}
