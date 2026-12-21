import Button from '../button'
import { LockKeyhole } from '../icons'
import Panel from '../panel'
import Status from '../status'
import type { TeacherDocumentType } from '../../../services/teacherDocumentService'

interface TeacherDocumentsLockScreenProps {
  missingTypes: TeacherDocumentType[]
  onOpenDocuments: () => void
}

export default function TeacherDocumentsLockScreen({
  missingTypes,
  onOpenDocuments,
}: TeacherDocumentsLockScreenProps) {
  return (
    <Panel className="mx-auto w-full max-w-2xl">
      <div className="flex flex-col items-start gap-5">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-xl bg-badge-warning-background text-badge-warning-text"
        >
          <LockKeyhole size={24} />
        </span>

        <div className="space-y-2">
          <h1 className="text-2xl leading-8 font-semibold text-text-primary">
            Nộp đủ giấy tờ để tiếp tục
          </h1>
          <p className="text-sm leading-6 text-text-secondary">
            Các chức năng giảng dạy được mở khóa ngay sau khi bạn nộp đủ các loại giấy tờ bắt buộc.
          </p>
        </div>

        {missingTypes.length > 0 && (
          <div className="w-full space-y-2">
            <p className="text-sm font-medium text-text-primary">Còn thiếu</p>
            <ul className="flex flex-wrap gap-2">
              {missingTypes.map((type) => (
                <li key={type.id}>
                  <Status tone="warning">{type.name}</Status>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Button onClick={onOpenDocuments}>Nộp giấy tờ</Button>
      </div>
    </Panel>
  )
}
