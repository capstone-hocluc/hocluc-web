interface SubjectNode {
  id: string
  label: string
  parentId?: string
}

/**
 * The subjects a workbook can be imported into: those with no subject under them, a sub-subject
 * named after its parent. The subject on screen is picked when it is one of them; a parent with a
 * single sub-subject picks that one; anything else leaves the choice to the person.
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
  const children = subjects.filter((s) => s.parentId && s.parentId === currentId)
  const initialId =
    currentId && leaves.some((s) => s.id === currentId)
      ? currentId
      : children.length === 1
        ? children[0].id
        : null
  return { subjects: leaves, initialId }
}
