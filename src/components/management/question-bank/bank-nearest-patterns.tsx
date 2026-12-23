import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getNearestBankPatterns } from '../../../services/questionBankService'
import Button from '../../console/button'
import Notice from '../../console/notice'
import { Skeleton } from '../../tailgrids/core/skeleton'

const ROW =
  'flex w-full items-center justify-between gap-3 rounded-lg border border-card-border bg-card-background px-3 py-2 text-start text-sm text-text-primary'

function percent(probability: number) {
  const rounded = Math.round(probability * 100)
  return rounded < 1 ? '<1%' : `${rounded}%`
}

/** The patterns the labelling model finds one question closest to, likeliest first; a click labels it with that one. */
export default function BankNearestPatterns({
  questionId,
  busy,
  onPick,
}: {
  questionId: string
  busy: boolean
  onPick: (patternCode: string) => void
}) {
  const nearest = useScheduleResource(`bank-nearest-patterns:${questionId}`, () => getNearestBankPatterns(questionId))

  if (nearest.status === 'error') {
    return (
      <Notice tone="warning">
        <span>{nearest.errorMessage}</span>
        <Button size="sm" appearance="outline" onClick={nearest.reload}>
          Thử lại
        </Button>
      </Notice>
    )
  }
  if (!nearest.data) {
    return (
      <div role="status" aria-label="Đang tìm nhãn gần nhất" className="flex flex-col gap-1.5">
        {['w-36', 'w-44', 'w-28', 'w-40'].map((width) => (
          <div key={width} className={ROW}>
            <Skeleton className={`h-5 ${width}`} />
            <Skeleton className="h-5 w-8" />
          </div>
        ))}
      </div>
    )
  }

  const { patterns, none } = nearest.data
  return (
    <div className="flex flex-col gap-1.5">
      <ul aria-label="Nhãn gần nhất" className="m-0 flex list-none flex-col gap-1.5 p-0">
        {patterns.map((pattern) => (
          <li key={pattern.code}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(pattern.code)}
              className={`${ROW} cursor-pointer outline-none hover:bg-background-gray-secondary focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <span className="min-w-0 break-words">
                {pattern.nameVi}
                {pattern.current && <span className="text-text-tertiary"> (đang gắn)</span>}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{percent(pattern.probability)}</span>
            </button>
          </li>
        ))}
      </ul>
      {none > (patterns[0]?.probability ?? 0) && (
        <p className="m-0 text-xs text-text-secondary">
          {percent(none)} khả năng bộ nhãn chưa có dạng hợp với câu này.
        </p>
      )}
    </div>
  )
}
