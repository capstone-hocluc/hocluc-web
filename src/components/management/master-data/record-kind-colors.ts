import type { RecordKind } from './master-data-tables'

/**
 * Each kind of label-set record keeps one colour wherever it shows: a square dot, a badge of that colour, or a
 * box tinted like that badge.
 */
export const RECORD_KIND = {
  patterns: {
    label: 'Dạng câu',
    dot: 'bg-badge-blue-text',
    badge: 'blue',
    box: 'bg-badge-blue-background text-badge-blue-text',
  },
  skills: {
    label: 'Kỹ năng',
    dot: 'bg-badge-cyan-text',
    badge: 'cyan',
    box: 'bg-badge-cyan-background text-badge-cyan-text',
  },
  microSkills: {
    label: 'Micro-skill',
    dot: 'bg-badge-orange-text',
    badge: 'orange',
    box: 'bg-badge-orange-background text-badge-orange-text',
  },
  errorCodes: {
    label: 'Lỗi sai thường gặp',
    dot: 'bg-badge-rose-text',
    badge: 'rose',
    box: 'bg-badge-rose-background text-badge-rose-text',
  },
} as const satisfies Record<
  Exclude<RecordKind, 'domains'>,
  { label: string; dot: string; badge: string; box: string }
>
