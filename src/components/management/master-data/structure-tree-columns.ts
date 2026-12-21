/**
 * The structure tree's column widths, set once on its frame. They follow the frame's width (it is a size
 * container) between a floor that keeps names readable and a ceiling that keeps the lines short.
 */
export const TREE_WIDTHS =
  '@container [--tree-domain:clamp(8rem,17cqw,13rem)] [--tree-pattern:clamp(9.5rem,22cqw,16rem)] [--tree-skill:clamp(10.5rem,25cqw,19rem)]'

/** The heads over the tree: each as wide as its level's column plus the indent a child takes. */
export const HEAD_COLUMNS =
  'grid-cols-[calc(var(--tree-domain)_+_1.5rem)_calc(var(--tree-pattern)_+_1.5rem)_calc(var(--tree-skill)_+_1.5rem)_minmax(0,1fr)]'

/**
 * Each level's own column, followed by the room its children take. A micro-skill sits 0.75rem in under its
 * skill, so its column is that much narrower and the mistake it leads to still starts under its head.
 */
export const LEVEL_COLUMN = {
  domain: 'grid-cols-[var(--tree-domain)_minmax(0,1fr)]',
  pattern: 'grid-cols-[var(--tree-pattern)_minmax(0,1fr)]',
  skill: 'grid-cols-[var(--tree-skill)_minmax(0,1fr)]',
  micro: 'grid-cols-[calc(var(--tree-skill)_-_0.75rem)_minmax(0,1fr)]',
} as const
