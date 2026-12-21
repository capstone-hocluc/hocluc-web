import Button from '../console/button'
import { UserRound } from '../console/icons'

interface TeacherProfileNotFoundProps {
  onBackToHome: () => void
}

export default function TeacherProfileNotFound({ onBackToHome }: TeacherProfileNotFoundProps) {
  return (
    <div
      role="status"
      className="flex flex-col items-center gap-4 rounded-2xl border border-card-border bg-card-background px-6 py-12 text-center"
    >
      <span
        aria-hidden="true"
        className="grid size-14 place-items-center rounded-2xl bg-background-gray-secondary text-icon-primary"
      >
        <UserRound size={26} />
      </span>
      <div className="space-y-1">
        <h1 className="text-xl! leading-snug! font-semibold! tracking-normal! text-text-primary">Không tìm thấy giảng viên</h1>
        <p className="text-sm text-text-secondary">
          Hồ sơ giảng viên này không tồn tại hoặc hiện không còn công khai.
        </p>
      </div>
      <Button onClick={onBackToHome}>Về trang chủ</Button>
    </div>
  )
}
