import type { MasterDataContent, MdMapping } from '../../../services/masterDataService'
import type { EditTarget } from './master-data-editor-dialog'
import type { DeleteTarget } from './master-data-delete-dialog'
import type { RecordKind } from './master-data-tables'
import { KIND_NOUNS } from './master-data-rules'

/**
 * A change asked for on a version that cannot change. It is carried over to the draft the version
 * is copied into: ids differ between versions, so a record is named by its code and a mapping by
 * the pattern, skill and micro-skill it links.
 */
export type DraftAction =
  | { type: 'edit'; target: EditTarget; key: RecordKey | null }
  | { type: 'delete'; target: DeleteTarget; key: RecordKey }
  | { type: 'addPattern' }

type MappingKey = Pick<MdMapping, 'patternCode' | 'skillCode' | 'microSkillCode'>
type RecordKey = { kind: RecordKind; code: string } | { kind: 'mappings'; mapping: MappingKey }

/** What to open on the draft once its content is on screen. */
export type ResolvedDraftAction =
  | { type: 'edit'; target: EditTarget }
  | { type: 'delete'; target: DeleteTarget }
  | { type: 'addPattern' }
  | { type: 'missing'; message: string }

const sameMapping = (a: MappingKey) => (b: MappingKey) =>
  a.patternCode === b.patternCode &&
  a.skillCode === b.skillCode &&
  (a.microSkillCode ?? null) === (b.microSkillCode ?? null)

const mappingKey = ({ patternCode, skillCode, microSkillCode }: MappingKey): MappingKey => ({
  patternCode,
  skillCode,
  microSkillCode,
})

export function editAction(target: EditTarget): DraftAction {
  if (!target.record) return { type: 'edit', target, key: null }
  return {
    type: 'edit',
    target,
    key:
      target.kind === 'mappings'
        ? { kind: 'mappings', mapping: mappingKey(target.record) }
        : { kind: target.kind, code: target.record.code },
  }
}

/** A delete target carries only an id, so the record is looked up in the version it came from. */
export function deleteAction(target: DeleteTarget, source: MasterDataContent): DraftAction | null {
  if (target.kind !== 'mappings')
    return { type: 'delete', target, key: { kind: target.kind, code: target.code } }
  const mapping = source.mappings.find((m) => m.id === target.id)
  return mapping
    ? { type: 'delete', target, key: { kind: 'mappings', mapping: mappingKey(mapping) } }
    : null
}

function findRecord(content: MasterDataContent, key: RecordKey) {
  if (key.kind === 'mappings') return content.mappings.find(sameMapping(key.mapping))
  const rows: { id: string; code: string }[] = content[key.kind]
  return rows.find((row) => row.code === key.code)
}

const missing = (key: RecordKey, versionLabel: string): ResolvedDraftAction => ({
  type: 'missing',
  message:
    key.kind === 'mappings'
      ? `Bản nháp v${versionLabel} không còn liên kết ${key.mapping.patternCode} › ${key.mapping.skillCode}.`
      : `Bản nháp v${versionLabel} không còn ${KIND_NOUNS[key.kind]} ${key.code}.`,
})

/** The same action, pointed at the draft's own copy of the record. */
export function resolveDraftAction(
  action: DraftAction,
  draft: MasterDataContent,
  versionLabel: string
): ResolvedDraftAction {
  if (action.type === 'addPattern') return action
  if (action.type === 'delete') {
    const record = findRecord(draft, action.key)
    return record
      ? { type: 'delete', target: { ...action.target, id: record.id } }
      : missing(action.key, versionLabel)
  }
  const { target, key } = action
  if (!key) {
    // A new mapping is added under a pattern, which has to be in the draft too.
    if (target.kind === 'mappings' && target.patternCode) {
      const pattern = { kind: 'patterns', code: target.patternCode } as const
      if (!findRecord(draft, pattern)) return missing(pattern, versionLabel)
    }
    return { type: 'edit', target }
  }
  const record = findRecord(draft, key)
  if (!record) return missing(key, versionLabel)
  return { type: 'edit', target: { ...target, record } as EditTarget }
}
