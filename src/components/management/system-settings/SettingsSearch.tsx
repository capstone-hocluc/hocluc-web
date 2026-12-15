import { Search } from '../../console/icons'
import { fieldControlClass } from '../../console/form-field'

export default function SettingsSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <div className="relative w-full max-w-sm"><Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-icon-tertiary" /><input aria-label="Tìm kiếm cấu hình" placeholder="Tìm kiếm cấu hình" value={value} onChange={(e) => onChange(e.target.value)} className={`${fieldControlClass} pl-10`} /></div>
}
