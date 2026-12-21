import { BrainIcon } from 'lucide-react'
import type { ReasoningMessagePartComponent } from '@assistant-ui/react'
import { MarkdownText } from '@/components/assistant-ui/elements/markdown-text'

/** What a stage found or means to do, in its words: a line of the stage's steps, headed by a thought icon. */
export const StageNote: ReasoningMessagePartComponent = ({ text }) =>
  text.trim() === '' ? null : (
    <div data-slot="run-step-note" className="flex min-w-0 gap-2 py-1">
      <BrainIcon aria-hidden className="mt-[0.2em] size-4 shrink-0" />
      {/* A stage's report is a note under a step: its headings stay at the size of its text. */}
      <div className="min-w-0 flex-1 [&_.aui-md-h1]:text-sm [&_.aui-md-h2]:text-sm [&_.aui-md-h3]:text-sm [&_.aui-md-h1]:mt-3 [&_.aui-md-h2]:mt-3">
        <MarkdownText />
      </div>
    </div>
  )
