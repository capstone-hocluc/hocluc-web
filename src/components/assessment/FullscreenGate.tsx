import * as AlertDialog from '@radix-ui/react-alert-dialog'
import Button from '../ui/Button'

interface FullscreenGateProps {
  /** The student was fullscreen and has just left it. */
  left: boolean
  onEnter: () => void
  onExit: () => void
}

/**
 * Holds the paper while the attempt is not fullscreen: back to fullscreen, or leave (which asks once more). Esc does
 * not close it, so the paper stays covered until the student chooses.
 */
function FullscreenGate({ left, onEnter, onExit }: FullscreenGateProps) {
  return (
    <AlertDialog.Root open>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-90 grid place-items-center bg-[#0d1326] p-5">
          <AlertDialog.Content onEscapeKeyDown={(event) => event.preventDefault()}
            className="w-full max-w-[440px] rounded-2xl bg-surface p-6 shadow-[0_30px_60px_-20px_rgba(17,24,58,0.4)]">
            <AlertDialog.Title className="mb-2.5 text-[17px] font-bold text-text-heading">
              {left ? 'Bạn vừa thoát chế độ toàn màn hình' : 'Bài thi làm ở chế độ toàn màn hình'}
            </AlertDialog.Title>
            <AlertDialog.Description className="mb-5 text-[13.5px] leading-[1.6] text-text-secondary">
              {left
                ? 'Đề thi được che lại cho tới khi bạn quay lại toàn màn hình. Đồng hồ vẫn đang chạy.'
                : 'Đề thi chỉ hiện ở chế độ toàn màn hình. Đồng hồ đang chạy.'}
            </AlertDialog.Description>
            <div className="flex gap-2.5">
              <Button appearance="outline" className="flex-1 border-border-primary bg-surface-soft text-text-heading hover:bg-surface-hover"
                onClick={onExit}>Thoát bài kiểm tra</Button>
              <Button className="flex-1" onClick={onEnter}>{left ? 'Quay lại toàn màn hình' : 'Vào toàn màn hình'}</Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Overlay>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

export default FullscreenGate
