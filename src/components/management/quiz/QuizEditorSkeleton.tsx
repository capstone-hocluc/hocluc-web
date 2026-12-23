import { cn } from '../../../lib/cn'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { ExamListPanel } from '../ai-assistant/WorkspaceTree'
import EditorFrame from './EditorFrame'
import { useEditorLayout } from './editor-layout'

/** The editor while its quiz loads: the header, the toolbar, the rail and one sheet, each where the editor puts it. */
export default function QuizEditorSkeleton() {
  const [layout] = useEditorLayout()
  const workspace = layout === 'workspace'
  const header = (
    <header
      className={cn(
        'flex shrink-0 items-center gap-4',
        workspace ? 'h-12 bg-card-background px-2 sm:px-3' : 'border-b border-card-border px-4 py-2.5 sm:px-6'
      )}
    >
      <div className="flex flex-1 items-center gap-2">
        <Skeleton className="size-9 rounded-lg" />
        <Skeleton className="hidden h-7 w-6 rounded-md sm:block" />
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-5 w-20 rounded-lg" />
          </div>
          <Skeleton className="w-40" />
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-10 w-24 rounded-lg max-sm:hidden" />
        <Skeleton className="h-10 w-32 rounded-lg" />
        <Skeleton className="h-10 w-36 rounded-lg max-sm:hidden" />
        <Skeleton className="size-9 rounded-lg" />
      </div>
    </header>
  )
  return (
    <EditorFrame
      layout={layout}
      header={header}
      label="Đang tải bài kiểm tra"
      busy
      toolbar={<Skeleton className="h-8 w-full" />}
      rail={(chrome) => (
        <ExamListPanel {...chrome}>
          <div className="flex flex-col gap-2 px-3">
            <Skeleton className="mb-2 h-5 w-32" />
            {[0, 1, 2, 3, 4, 5].map(row => <Skeleton key={row} className="h-7 w-full rounded-full" />)}
          </div>
        </ExamListPanel>
      )}
    >
      <div className="min-w-0 flex-1 overflow-hidden bg-background-gray-secondary p-4">
        <div className="mx-auto aspect-[210/297] w-full max-w-3xl space-y-4 rounded-sm bg-card-background p-10">
          <Skeleton className="mx-auto h-5 w-2/5" />
          {[0, 1, 2, 3, 4, 5].map((row) => <Skeleton key={row} className="h-4 w-4/5" />)}
        </div>
      </div>
    </EditorFrame>
  )
}
