import type { RecordKind } from './master-data-tables'

/** Each kind of label-set record keeps one colour wherever it shows: a square dot, or a badge of that colour. */
export const RECORD_KIND = {
  patterns: { label: 'Dạng câu', dot: 'bg-badge-blue-text', badge: 'blue' },
  skills: { label: 'Kỹ năng', dot: 'bg-badge-cyan-text', badge: 'cyan' },
  microSkills: { label: 'Micro-skill', dot: 'bg-badge-orange-text', badge: 'orange' },
  errorCodes: { label: 'Lỗi sai thường gặp', dot: 'bg-badge-rose-text', badge: 'rose' },
} as const satisfies Record<Exclude<RecordKind, 'domains'>, { label: string; dot: string; badge: string }>
