import { useState } from 'react'
import Button from '../../../console/button'
import Notice from '../../../console/notice'
import { Skeleton } from '../../../tailgrids/core/skeleton'
import { paper, pressable } from '../../../assistant-ui/elements/console-surfaces'
import { cn } from '../../../../lib/cn'
import type { AiPatternChoice } from '../../../../services/aiAssistantService'
import { useNearestPatterns } from './use-nearest-patterns'

const row = 'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start text-sm text-text-primary'

function percent(probability: number) {
  const rounded = Math.round(probability * 100)
  return rounded < 1 ? '<1%' : `${rounded}%`
}

/** The existing patterns a flagged question is closest to, likeliest first; a click gives it that pattern. */
export default function PatternPicker({
  conversationId,
  itemId,
  words,
  onPick,
}: {
  conversationId: string
  itemId: string
  /** What the question says now: the closest patterns are looked up again when it changes. */
  words: string
  /** Sets the pattern and says how it went. */
  onPick: (choice: AiPatternChoice) => Promise<void>
}) {
  const { choices, error, retry } = useNearestPatterns(conversationId, itemId, words)
  const [picking, setPicking] = useState<string | null>(null)

  if (error) {
    return (
      <Notice tone="warning">
        <span>{error}</span>
        <Button size="sm" appearance="outline" onClick={retry}>
          Thử lại
        </Button>
      </Notice>
    )
  }

  const fits = choices?.patterns[0]?.probability ?? 0
  return (
    <section aria-label="Chọn nhãn gần nhất" className="flex flex-col gap-1.5">
      <h4 className="m-0 text-xs font-semibold text-text-secondary">Chọn nhãn gần nhất</h4>
      {!choices ? (
        <div role="status" aria-label="Đang tìm nhãn gần nhất" className="flex flex-col gap-1.5">
          {['w-36', 'w-44', 'w-28', 'w-40'].map((width) => (
            <div key={width} className={cn(paper, row, 'h-9.5')}>
              <Skeleton className={width} />
              <Skeleton className="w-8" />
            </div>
          ))}
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {choices.patterns.map((choice) => (
            <li key={choice.code}>
              <button
                type="button"
                disabled={picking !== null}
                aria-busy={picking === choice.code}
                onClick={() => {
                  setPicking(choice.code)
                  void onPick(choice).finally(() => setPicking(null))
                }}
                className={cn(
                  paper,
                  pressable,
                  row,
                  'outline-none focus-visible:ring-1 focus-visible:ring-text-primary/25 disabled:cursor-not-allowed disabled:opacity-60'
                )}
              >
                <span className="min-w-0 break-words">
                  {choice.name}
                  {choice.current && <span className="text-text-tertiary"> (đang gắn)</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{percent(choice.probability)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {choices && choices.none > fits && (
        <p className="m-0 text-xs text-text-secondary">
          {percent(choices.none)} khả năng bộ nhãn chưa có dạng hợp với câu này.
        </p>
      )}
    </section>
  )
}
