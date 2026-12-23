import { useState } from 'react'
import { useQuizAccess } from '../../../hooks/useQuizAccess'
import { isQuizPage, quizMenuPage } from '../../../lib/console-routes'
import { pageTabs } from '../../../lib/console-nav'
import type { UserRole } from '../../../services/userService'
import { ForbiddenPage } from '../../console/access-states'
import { useConsoleFocused } from '../../console/console-focus'
import Notice from '../../console/notice'
import { PageTabsList } from '../../console/page-tabs'
import { TeacherAttempts } from '../quiz-review-screens'
import QuizScreen from './QuizScreen'
import MockExamScreen from './MockExamScreen'
import QuizDetails from './QuizDetails'
import { OpenQuizContext } from './exam-rail-open'
import { Tabs, TabsContent } from '../../ui/Tabs'

/** The last action's message, for the tab it was made on. */
type QuizNotice = { menu: string; text: string }

function QuizPage({ role, page, readOnly, openedFrom, onOpenedFrom, notice, onNotice, forceCopyIds, onForceCopy, onNavigate }: {
  role: UserRole; page: string; readOnly: boolean
  /** The list the open editor came from, and where to note it. */
  openedFrom: string | null; onOpenedFrom: (page: string | null) => void
  notice: QuizNotice | null; onNotice: (notice: QuizNotice | null) => void
  /** Exams hidden in this visit: as drafts they are still changed through a copy. */
  forceCopyIds: ReadonlySet<string>; onForceCopy: (id: string) => void
  onNavigate: (page: string) => void
}) {
  // An editor that takes the whole window leaves no room for the last action's notice above it.
  const workspaceOpen = useConsoleFocused()
  const menu = quizMenuPage(page)
  const creating = page === 'quizzes-new' || page === 'mock-exams-new' || page === 'placements-new'
  const editing = page.match(/^(?:quizzes|mock-exams|placements)-edit-([0-9a-f-]+)$/i)?.[1] ?? null
  const viewing = page.match(/^(?:quizzes|mock-exams|placements)-view-([0-9a-f-]+)$/i)?.[1] ?? null
  // A direct editor URL is denied before fetching or mounting any editor.
  if (readOnly && (creating || editing)) return <ForbiddenPage />
  // The editor is the address: opening a quiz goes to its /edit address, leaving it (saved, published or not) goes back
  // to the list it was opened from, so a reload or Back never lands in an editor that was
  // closed. An editor opened by its own address goes back to the whole list.
  const openEditor = (id: string | null) => {
    if (id) {
      if (!editing) onOpenedFrom(menu)
      onNavigate(`${menu}-edit-${id}`)
      return
    }
    onOpenedFrom(null)
    onNavigate(editing ? (openedFrom ?? menu) : menu)
  }
  // A save closes the editor before it reports: the message is kept above this page, which the new address mounts anew.
  const shownNotice = notice?.menu === menu ? notice.text : ''
  const setNotice = (text: string) => onNotice(text ? { menu, text } : null)
  if (viewing) return <QuizDetails quizId={viewing} onBack={() => onNavigate(menu)}
    examWriting={menu === 'mock-exams' && !readOnly ? {
      forceCopy: forceCopyIds.has(viewing),
      onEdit: (id, copied) => {
        if (copied) setNotice('Đã tạo bản nháp để chỉnh sửa. Đề gốc chưa bị thay đổi.')
        openEditor(id)
      },
    } : undefined} />
  const tabs = pageTabs(role, menu)
  const navigation = tabs.length > 0 ? <PageTabsList tabs={tabs} label="Loại bài kiểm tra" /> : undefined
  const switchTab = (next: string) => {
    onNotice(null)
    onNavigate(next)
  }
  return <Tabs value={menu} onValueChange={switchTab} activationMode="manual" className="min-w-0">
    <TabsContent value={menu} className="flex min-w-0 flex-col gap-4">
      {shownNotice && !workspaceOpen && <Notice role="status">{shownNotice}</Notice>}
      <OpenQuizContext.Provider value={openEditor}>
      {menu === 'attempts'
        ? <TeacherAttempts navigation={navigation} />
        : menu === 'mock-exams'
        ? <MockExamScreen navigation={navigation} readOnly={readOnly} startCreating={creating} editorId={editing} onEditorChange={openEditor}
            onView={(id) => { onNotice(null); onNavigate(`${menu}-view-${id}`) }}
            forceCopyIds={forceCopyIds} onForceCopy={onForceCopy} onAction={setNotice} />
        : <QuizScreen navigation={navigation} readOnly={readOnly}
            startCreating={creating} editorId={editing} onEditorChange={openEditor} onAction={setNotice} />}
      </OpenQuizContext.Provider>
    </TabsContent>
  </Tabs>
}

export default function QuizConsoleScreen({ role, page, onNavigate }: {
  role: UserRole; page: string; onNavigate: (page: string) => void
}) {
  const access = useQuizAccess()
  // The list an open editor came from, to go back to when it closes. Kept here: the page below is mounted anew per address.
  const [openedFrom, setOpenedFrom] = useState<string | null>(null)
  const [notice, setNotice] = useState<QuizNotice | null>(null)
  // Kept here too, so that reading an exam and going back does not forget it.
  const [forceCopyIds, setForceCopyIds] = useState<ReadonlySet<string>>(() => new Set())
  if (!access.canRead || access.role !== role || !isQuizPage(page)) return <ForbiddenPage />
  // Drop drafts, selected quizzes and pending state on identity/active-role/route changes.
  return <QuizPage key={`${access.identity}:${page}`} role={role} page={page}
    readOnly={!access.canWrite} openedFrom={openedFrom} onOpenedFrom={setOpenedFrom}
    notice={notice} onNotice={setNotice} forceCopyIds={forceCopyIds}
    onForceCopy={(id) => setForceCopyIds((current) => new Set(current).add(id))} onNavigate={onNavigate} />
}
