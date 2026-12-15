import { Skeleton } from '../../tailgrids/core/skeleton'
import '../quiz/quiz-paper.css'
import './bank-question-editor.css'

export default function BankEditorSkeleton() {
  return (
    <div role="status" aria-label="Đang tải trình soạn câu" className="bank-editor-content min-w-0 flex-1">
      <div className="bank-editor-layout">
        <div className="quiz-paper bank-editor-paper space-y-4">
          <Skeleton className="h-4 w-4/5" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-4 w-full" />)}
          </div>
          <div className="bank-paper-solution space-y-2 pt-3">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-card-border bg-card-background p-4">
          <Skeleton className="h-5 w-24" />
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
          ))}
          <Skeleton className="h-9 w-16 rounded-lg" />
        </div>
      </div>
    </div>
  )
}
