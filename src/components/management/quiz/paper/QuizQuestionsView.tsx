import { useState } from 'react'
import { ConsoleSubTabsList, ConsoleSubTabsTrigger, ConsoleTabs, ConsoleTabsContent } from '../../../console/tabs'
import type { ExamPaper } from '../../ai-assistant/exam-format'
import QuizQuestionTable from './QuizQuestionTable'
import QuizSheet from './QuizSheet'
import { useQuizViewMode } from './quiz-view-mode'

/** A quiz's questions, on A4 sheets or as a dense list, whichever the viewer chose last. Only the one chosen is built. */
export default function QuizQuestionsView({ paper, label }: { paper: ExamPaper; label: string }) {
  const [mode, setMode] = useQuizViewMode()
  // The sheet puts its page count and PDF download here, on the row of the tabs.
  const [toolbarSlot, setToolbarSlot] = useState<HTMLDivElement | null>(null)
  return (
    <ConsoleTabs value={mode} onValueChange={(value) => setMode(value === 'list' ? 'list' : 'paper')} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ConsoleSubTabsList aria-label="Cách xem câu hỏi">
          <ConsoleSubTabsTrigger value="paper">Giấy A4</ConsoleSubTabsTrigger>
          <ConsoleSubTabsTrigger value="list">Danh sách</ConsoleSubTabsTrigger>
        </ConsoleSubTabsList>
        <div ref={setToolbarSlot} />
      </div>
      <ConsoleTabsContent value="paper" className="pt-0">
        {mode === 'paper' && <QuizSheet paper={paper} label={label} toolbarSlot={toolbarSlot} />}
      </ConsoleTabsContent>
      <ConsoleTabsContent value="list" className="pt-0">
        {mode === 'list' && <QuizQuestionTable paper={paper} />}
      </ConsoleTabsContent>
    </ConsoleTabs>
  )
}
