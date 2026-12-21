import { Skeleton } from '../../tailgrids/core/skeleton'
import QuestionAreaMenu from './QuestionAreaMenu'
import type { QuestionAreas } from './use-question-areas'

/** Where a row of the question list shows its area, over the row's right end; a skeleton while the areas are read. */
export default function QuestionAreaCell({ areas, number, serverId }: {
  areas: QuestionAreas
  number: number
  /** Null for a question the server has not stored yet: it has no area to show. */
  serverId: string | null
}) {
  if (!areas.ready) return <Skeleton aria-label="Đang tải lĩnh vực" className="h-5 w-20" />
  if (!serverId) return null
  return (
    <QuestionAreaMenu number={number} tag={areas.tagOf(serverId)} choices={areas.choices}
      disabled={areas.savingId === serverId} onPick={areaId => void areas.pick(serverId, areaId)} />
  )
}
