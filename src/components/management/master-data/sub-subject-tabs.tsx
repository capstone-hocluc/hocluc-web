import { ConsoleSubTabsList, ConsoleSubTabsTrigger, ConsoleTabs } from '../../console/tabs'

const ALL = 'all'

/**
 * Which sub-subject's label set a subject over several manages on its own page: one of them, with its
 * versions and edits, or all of them together, read only.
 */
export default function SubSubjectTabs({
  subjects,
  value,
  onChange,
}: {
  subjects: { id: string; label: string }[]
  /** The sub-subject picked; null for all of them. */
  value: string | null
  onChange: (id: string | null) => void
}) {
  return (
    <ConsoleTabs
      value={value ?? ALL}
      onValueChange={(next) => onChange(next === ALL ? null : next)}
    >
      <ConsoleSubTabsList aria-label="Môn con">
        <ConsoleSubTabsTrigger value={ALL}>Tất cả</ConsoleSubTabsTrigger>
        {subjects.map((subject) => (
          <ConsoleSubTabsTrigger key={subject.id} value={subject.id}>
            {subject.label}
          </ConsoleSubTabsTrigger>
        ))}
      </ConsoleSubTabsList>
    </ConsoleTabs>
  )
}
