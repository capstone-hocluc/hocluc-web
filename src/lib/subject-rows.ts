import type { Category } from '../services/categoryService'

/** Only active top-level subjects; an inactive parent's children are not promoted. */
export function mainSubjects(categories: Category[]) {
  return categories.filter((category) => category.active && !category.parentId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'))
}

export function subjectFamilyIds(categories: Category[], rootId: string): string[] {
  const ids = new Set([rootId])
  let changed = true
  while (changed) {
    changed = false
    for (const category of categories) {
      if (category.parentId && ids.has(category.parentId) && !ids.has(category.id)) {
        ids.add(category.id)
        changed = true
      }
    }
  }
  return [...ids]
}

/** Active subjects, parents first, each followed by its sub-subjects, so a grant on a parent reads as covering the rows under it. */
export function subjectRows(categories: Category[]) {
  const active = categories.filter((category) => category.active)
  const byOrder = (a: Category, b: Category) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi')
  const roots = active.filter((category) => !category.parentId || !active.some((item) => item.id === category.parentId)).sort(byOrder)
  return roots.flatMap((root) => [
    { category: root, child: false },
    ...active.filter((item) => item.parentId === root.id).sort(byOrder).map((category) => ({ category, child: true })),
  ])
}
