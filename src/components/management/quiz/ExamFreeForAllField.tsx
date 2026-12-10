import { Checkbox } from '../../tailgrids/core/checkbox'

/** Whether a mock exam is also listed on the public free mock exam page, open to every student. */
export default function ExamFreeForAllField({ checked, onChange, disabled }: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled: boolean
}) {
  return (
    <Checkbox isSelected={checked} onChange={onChange} isDisabled={disabled} className="items-start text-sm text-text-primary">
      <span className="flex flex-col gap-0.5">
        <span className="font-medium">Mở miễn phí trên website</span>
        <span className="text-text-secondary">Hiện ở trang Thi thử miễn phí, học sinh nào cũng làm được, không cần mua khóa.</span>
      </span>
    </Checkbox>
  )
}