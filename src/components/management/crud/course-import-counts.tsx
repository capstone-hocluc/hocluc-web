import type { CourseImportCounts as Counts } from '../../../services/courseImportService'

const LABELS: { key: keyof Counts; label: string }[] = [
  { key: 'roadmaps', label: 'Lộ trình' },
  { key: 'sectionCourses', label: 'Khóa chuyên đề' },
  { key: 'phases', label: 'Giai đoạn' },
  { key: 'links', label: 'Khóa trong lộ trình' },
  { key: 'chapters', label: 'Chương' },
  { key: 'lessons', label: 'Bài học' },
  { key: 'teachers', label: 'Giáo viên' },
]

/** What the file makes, one number per kind of row. */
export default function CourseImportCounts({ counts }: { counts: Counts }) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      {LABELS.map(({ key, label }) => (
        <div key={key} className="rounded-lg bg-background-gray-secondary px-3 py-2">
          <dt className="text-text-tertiary">{label}</dt>
          <dd className="mt-0.5 text-lg font-semibold text-text-primary">{counts[key]}</dd>
        </div>
      ))}
    </dl>
  )
}
