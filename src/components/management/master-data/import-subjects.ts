interface SubjectNode {
  id: string
  label: string
  parentId?: string
}

/**
 * The subject whose label set a subject stands for. A label set lives on a subject with no subject under it, so
 * that is the subject itself; a parent with a single sub-subject stands for that one ("Tiếng Việt" for "Ngữ văn");
 * a parent with several stands for none of them.
 */
export function labelSetSubject(subjects: SubjectNode[], currentId: string | null): string | null {
  if (!currentId) return null
  const children = subjects.filter((s) => s.parentId === currentId)
  if (!children.length) return currentId
  return children.length === 1 ? children[0].id : null
}

/**
 * The subjects a workbook can be imported into: those with no subject under them, a sub-subject
 * named after its parent. The subject the one on screen stands for is picked; anything else leaves
 * the choice to the person.
 */
export function importSubjects(subjects: SubjectNode[], currentId: string | null) {
  const parents = new Set(subjects.flatMap((s) => (s.parentId ? [s.parentId] : [])))
  const labelOf = new Map(subjects.map((s) => [s.id, s.label]))
  const leaves = subjects
    .filter((s) => !parents.has(s.id))
    .map((s) => {
      const parent = s.parentId ? labelOf.get(s.parentId) : undefined
      return { id: s.id, name: parent ? `${parent} › ${s.label}` : s.label }
    })
  const own = labelSetSubject(subjects, currentId)
  return { subjects: leaves, initialId: own && leaves.some((s) => s.id === own) ? own : null }
}
