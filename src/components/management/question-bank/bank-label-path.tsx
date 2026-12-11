import { consoleTracePath } from '../../../lib/consoleTrace'

export type LabelKind = 'domains' | 'patterns' | 'skills' | 'microSkills'

export interface LabelStep {
  kind: LabelKind
  term: string
  code: string | null
  name: string | null | undefined
}

/** A question's label read top-down: field, pattern, skill, micro-skill. Names lead; codes stay small beside them. */
export default function BankLabelPath({ steps, subjectId }: { steps: LabelStep[]; subjectId: string | null }) {
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {steps.map((step, index) => {
        const last = index === steps.length - 1
        const name = step.name ?? step.code ?? '—'
        const href = subjectId && step.code
          ? consoleTracePath('taxonomy', { categoryId: subjectId, kind: step.kind, code: step.code })
          : null
        return (
          <li key={step.kind} className="relative flex gap-3 pb-3 last:pb-0">
            <span aria-hidden className="relative flex w-3 shrink-0 justify-center">
              <span className="mt-1.5 size-2 rounded-full bg-brand-500" />
              {!last && <span className="absolute top-4 bottom-[-0.25rem] w-px bg-card-border" />}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-xs text-text-tertiary">{step.term}</span>
              <div className="flex min-w-0 items-start justify-between gap-2">
                {href ? (
                  <a className="min-w-0 break-words text-sm font-medium text-text-primary hover:text-brand-500 hover:underline" href={href}>
                    {name}
                  </a>
                ) : (
                  <span className="min-w-0 break-words text-sm font-medium text-text-primary">{name}</span>
                )}
                {step.code && step.name && (
                  <span className="shrink-0 rounded bg-background-gray-secondary px-1.5 py-0.5 font-mono text-[11px] text-text-tertiary">
                    {step.code}
                  </span>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
