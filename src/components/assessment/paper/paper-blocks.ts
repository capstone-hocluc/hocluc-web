import type { QuizPaperGroup, QuizPaperSection, QuizQuestion } from '../../../services/assessmentService'

export interface PaperQuestion {
  question: QuizQuestion
  /** 0-based place on this sheet; the student sees index + 1, as in the navigator and the submit dialog. */
  index: number
}

export type PaperBlock =
  | { kind: 'heading'; key: string; level: 2 | 3; title: string }
  | { kind: 'group'; key: string; group: QuizPaperGroup; items: PaperQuestion[] }
  | { kind: 'question'; key: string; item: PaperQuestion }

function flatten(sections: QuizPaperSection[], into = new Map<string, QuizPaperSection>()) {
  for (const section of sections) {
    into.set(section.id, section)
    if (section.children?.length) flatten(section.children, into)
  }
  return into
}

/** The section and its parents, outermost first. */
function pathOf(sectionId: string | null | undefined, byId: Map<string, QuizPaperSection>) {
  const path: QuizPaperSection[] = []
  const seen = new Set<string>()
  let current = sectionId ? byId.get(sectionId) : undefined
  while (current && !seen.has(current.id)) {
    seen.add(current.id)
    path.unshift(current)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return path
}

/**
 * The sheet in reading order: a part's heading where a new part starts, then its questions, those sharing a passage
 * kept together under it. Built from the questions shown (a practice run covers only some sections), so numbers and
 * passages always match what is on screen.
 */
export function paperBlocks(
  questions: QuizQuestion[],
  sections: QuizPaperSection[] = [],
  groups: QuizPaperGroup[] = [],
): PaperBlock[] {
  const sectionsById = flatten(sections)
  const groupsById = new Map(groups.map((group) => [group.id, group]))
  const blocks: PaperBlock[] = []
  let previousPath: QuizPaperSection[] = []

  questions.forEach((question, index) => {
    const path = pathOf(question.sectionId, sectionsById)
    const changedAt = path.findIndex((section, depth) => previousPath[depth]?.id !== section.id)
    if (changedAt >= 0) {
      path.slice(changedAt).forEach((section, offset) => {
        blocks.push({ kind: 'heading', key: `${section.id}-${index}`, level: changedAt + offset === 0 ? 2 : 3, title: section.title })
      })
    }
    previousPath = path

    const item = { question, index }
    const group = question.groupId ? groupsById.get(question.groupId) : undefined
    const last = blocks[blocks.length - 1]
    if (group && last?.kind === 'group' && last.group.id === group.id) last.items.push(item)
    else if (group) blocks.push({ kind: 'group', key: `${group.id}-${index}`, group, items: [item] })
    else blocks.push({ kind: 'question', key: question.id, item })
  })
  return blocks
}
