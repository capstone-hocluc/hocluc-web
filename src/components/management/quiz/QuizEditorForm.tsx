import { lazy, Suspense, useMemo, useState } from 'react'
import { getCategories, type Category } from '../../../services/categoryService'
import type { TeacherQuizEditor } from '../../../services/teacherQuizService'
import { useMinWidth } from '../../../hooks/use-min-width'
import { usePageResource } from '../../../hooks/usePageResource'
import { Clock3, Send, Settings, Sparkles } from '../../console/icons'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import Notice from '../../console/notice'
import ConsoleSheet from '../../console/sheet'
import { SheetContent, SheetOverlay, SheetTitle } from '../../tailgrids/core/sheet'
import ScrollArea from '../../ui/ScrollArea'
import EditorFrame from './EditorFrame'
import EditorLayoutToggle from './EditorLayoutToggle'
import EditorTopBar from './EditorTopBar'
import ExamQuestionEditor from './ExamQuestionEditor'
import ExamQuestionRail from './ExamQuestionRail'
import ExamSettingsDialog from './ExamSettingsDialog'
import QuizDockSkeleton from './QuizDockSkeleton'
import QuizImportDialog from './QuizImportDialog'
import QuizLabelRun from './QuizLabelRun'
import QuizQuestionSkill from './QuizQuestionSkill'
import QuizSectionControls from './QuizSectionControls'
import QuizSettingsDialog from './QuizSettingsDialog'
import type { DraftQuestion, DraftSection } from './exam-draft'
import { validateExam } from './exam-settings'
import { useEditorLayout } from './editor-layout'
import QuizSheet from './paper/QuizSheet'
import { draftQuizToPaper } from './paper/quiz-to-paper'
import { useQuizEditor } from './useQuizEditor'
import { useQuizLabels } from './useQuizLabels'

const QuizAssistantDock = lazy(() => import('./QuizAssistantDock'))

export default function QuizEditorForm({
  initial, onCancel, onSaved, onReload, appendNotice, onAppendResult, refreshing, refreshError, onRetryRefresh,
}: {
  initial: TeacherQuizEditor
  onCancel: () => void
  onSaved: (message: string) => void
  onReload: () => void
  appendNotice: string
  onAppendResult: (message: string) => void
  refreshing: boolean
  refreshError: string
  onRetryRefresh: () => void
}) {
  const [layout] = useEditorLayout()
  const [railOpen, setRailOpen] = useState(false)
  // Where the sheet puts the exam document's toolbar and status bar, around it as in the AI exam workspace.
  const [docToolbar, setDocToolbar] = useState<HTMLDivElement | null>(null)
  const [docStatus, setDocStatus] = useState<HTMLDivElement | null>(null)
  const sheetChrome = useMemo(() => ({ toolbar: docToolbar, status: docStatus }), [docToolbar, docStatus])
  const {
    quiz, courseQuiz, kind, updateKind, settings, sections, numbered, selectedId, focusQuestion, settingsOpen, showSettings,
    chatOpen, chatMounted, closeChat, closePanel, toggleChat, error, busy, setBusy, fieldErrors, ambiguousQuestionSave,
    settingsLocked, published, canEditContent, canEditQuestions, importBlockedReason, appendBlockedReason,
    publishConfirmation, publishConfirmOpen, requestPublish, confirmPublish, cancelPublish,
    selectPaperItem, updateSettings, updateSection, updateQuestion, addSection, addQuestion, deleteQuestion,
    moveSection, removeSection, moveQuestion, reorderQuestion, shiftQuestion, save,
  } = useQuizEditor(initial, onSaved, refreshing || Boolean(refreshError))
  const settingsDocked = useMinWidth(courseQuiz ? 1024 : 1280) && (!courseQuiz || layout === 'workspace')
  const feedbackInDock = chatOpen && !settingsDocked && canEditContent
  const appendFeedback = (appendNotice || refreshError) && (
    <>
      {appendNotice && <Notice>{appendNotice}</Notice>}
      {refreshError && (
        <Notice tone="danger" role="alert">
          {refreshError}
          <Button size="sm" appearance="outline" onClick={onRetryRefresh}>Thử tải lại bài</Button>
        </Notice>
      )}
    </>
  )
  const serverQuizId = quiz.id
  const quizLabels = useQuizLabels(serverQuizId)
  const paper = useMemo(
    () => draftQuizToPaper(initial, sections, settings.title, Number(settings.duration) || null),
    [initial, sections, settings.title, settings.duration],
  )
  // An exam may go out as a placement test, which is analysed by subject: every exam question can carry one.
  const categories = usePageResource(() => courseQuiz ? Promise.resolve([] as Category[]) : getCategories(), [courseQuiz])
  const categoryOptions = (categories.data ?? []).filter((category) => category.active).map((category) => ({ id: category.id, label: category.name }))
  const activeEntry = numbered.find((entry) => entry.question.clientId === selectedId)
    ?? numbered.find((entry) => entry.section.clientId === selectedId)
  const activeSection = activeEntry?.section ?? sections.find((section) => section.clientId === selectedId) ?? sections[0] ?? null
  const railSelectedId = activeEntry ? activeEntry.question.clientId : selectedId
  const backLabel = courseQuiz ? 'Quay lại danh sách quiz' : 'Quay lại danh sách đề thi'
  const editableSections = sections.filter((section) => !section.unassigned)

  const numberOf = new Map(numbered.map((entry, index) => [entry.question.clientId, index + 1]))

  const questionEditor = (section: DraftSection, question: DraftQuestion) => {
    const number = numberOf.get(question.clientId) ?? 0
    const position = section.questions.indexOf(question)
    return (
      <ExamQuestionEditor
        key={question.clientId}
        question={question}
        number={number}
        skill={question.serverId && <QuizQuestionSkill quizId={serverQuizId} questionId={question.serverId} resource={quizLabels} />}
        sectionTitle={section.title}
        placement={!courseQuiz}
        focusQuestion={focusQuestion && question.clientId === selectedId}
        editable={canEditContent && question.editable}
        structureEditable={canEditQuestions}
        busy={busy}
        canMoveUp={position > 0}
        canMoveDown={position < section.questions.length - 1}
        categoryOptions={categoryOptions}
        categoriesReady={categories.status === 'ready'}
        categoriesLoading={categories.status === 'loading'}
        onChange={(update) => updateQuestion(section.clientId, question.clientId, update)}
        onMove={(direction) => moveQuestion(section.clientId, question.clientId, direction)}
        onDelete={() => deleteQuestion(section.clientId, question.clientId)}
        onPrevious={number > 1 ? () => selectPaperItem(numbered[number - 2].question.clientId) : null}
        onNext={number < numbered.length ? () => selectPaperItem(numbered[number].question.clientId) : null}
      />
    )
  }

  // In the drawer every choice also closes it, so the question it leads to is in view.
  const rail = (afterChoice?: () => void) => (
    <ExamQuestionRail sections={sections} selectedId={railSelectedId} canEditStructure={canEditQuestions} busy={busy}
      onSelect={(clientId) => { selectPaperItem(clientId); afterChoice?.() }}
      onAddQuestion={(sectionId) => { addQuestion(sectionId); afterChoice?.() }}
      onReorderQuestion={courseQuiz ? reorderQuestion : undefined}
      onShiftQuestion={courseQuiz ? shiftQuestion : undefined}
      onAddSection={() => { addSection(); afterChoice?.() }} />
  )

  const sectionIsEditable = activeSection && canEditQuestions && !activeSection.unassigned
  const sectionPosition = activeSection ? editableSections.indexOf(activeSection) : -1
  const sectionControls = sectionIsEditable && (
    <QuizSectionControls section={activeSection} position={sectionPosition + 1} busy={busy}
      canMoveUp={sectionPosition > 0} canMoveDown={sectionPosition < editableSections.length - 1}
      onTitleChange={(title) => updateSection(activeSection.clientId, { title })}
      onMove={(direction) => moveSection(activeSection.clientId, direction)} onRemove={() => removeSection(activeSection)} />
  )
  const categoryProblem = !courseQuiz && ['error', 'forbidden', 'not-found'].includes(categories.status)
  const questionPanel = selectedId && (activeEntry || sectionIsEditable) && (
    <ConsoleSheet open docked={settingsDocked} onClose={closePanel}
      title={activeEntry ? `Câu ${numberOf.get(activeEntry.question.clientId)}` : `Phần ${editableSections.indexOf(activeSection) + 1}`}>
      {categoryProblem && (
        <Notice tone="warning">
          {categories.errorMessage || 'Không tải được các môn bạn được phép xem. Có thể lưu nháp và bổ sung sau.'}
          <Button appearance="outline" onClick={categories.reload}>Thử tải môn học</Button>
        </Notice>
      )}
      {activeEntry && questionEditor(activeEntry.section, activeEntry.question)}
      {sectionControls}
    </ConsoleSheet>
  )

  return (
    <EditorFrame
      layout={layout}
      header={<EditorTopBar layout={layout} title={quiz.title} backLabel={backLabel} status={quiz.status} onBack={onCancel}>
        <Button appearance="ghost" aria-haspopup="dialog" onClick={() => showSettings(true)} disabled={busy}>
          <Settings size={15} />Thiết lập
        </Button>
        {canEditContent && (
          <Button appearance="ghost" aria-pressed={chatOpen} onClick={toggleChat} disabled={busy}>
            <Sparkles size={15} />Trợ lý AI
          </Button>
        )}
        <Button appearance="ghost" className={ambiguousQuestionSave ? undefined : 'max-sm:hidden'} onClick={onCancel} disabled={busy}>
          {ambiguousQuestionSave ? 'Quay về danh sách' : 'Hủy'}
        </Button>
        <Button appearance="outline" onClick={() => void save(false)} disabled={busy || published || ambiguousQuestionSave}>
          <Clock3 size={15} />{busy && !refreshError ? 'Đang lưu...' : 'Lưu thay đổi'}
        </Button>
        {quiz.status !== 'ARCHIVED' && (
          <Button onClick={requestPublish} disabled={busy || settingsLocked || published || ambiguousQuestionSave}>
            <Send size={15} />{busy && !refreshError ? 'Đang xử lý...' : 'Lưu và xuất bản'}
          </Button>
        )}
        <EditorLayoutToggle />
      </EditorTopBar>}
      notices={(error || ambiguousQuestionSave || (!feedbackInDock && appendFeedback)) && <>
        {error && <Notice tone="danger" role="alert" className="font-medium">{error}</Notice>}
        {!feedbackInDock && appendFeedback}
        {ambiguousQuestionSave && (
          <Notice tone="warning" role="alert" aria-live="assertive">
            Máy chủ có thể đã nhận một phần thay đổi câu hỏi nhưng phản hồi bị gián đoạn. Không gửi lại từ biểu mẫu này; hãy quay về danh sách và mở lại đề để kiểm tra.
          </Notice>
        )}
      </>}
      rail={rail()}
      railLabel="Mục lục đề"
      aside={<>
        {courseQuiz ? (
          <QuizSettingsDialog open={settingsOpen} onClose={() => showSettings(false)} quiz={quiz}
            values={{ title: settings.title, duration: settings.duration, attempts: settings.maxAttempts, showAnswers: settings.showAnswers }}
            onChange={(key, value) => updateSettings(key === 'attempts' ? 'maxAttempts' : key, value)}
            fieldErrors={fieldErrors} nameDisabled={busy || published || ambiguousQuestionSave}
            rulesDisabled={busy || published || settingsLocked || ambiguousQuestionSave} locked={settingsLocked} />
        ) : (
          <ExamSettingsDialog open={settingsOpen} onClose={() => showSettings(false)} kind={kind} onKindChange={updateKind} settings={settings}
            onChange={updateSettings} courseName={quiz.courseTitle ?? ''}
            error={error && error === validateExam(settings, kind, quiz) ? error : ''}
            nameDisabled={published || busy} rulesDisabled={published || settingsLocked || ambiguousQuestionSave || busy} locked={settingsLocked} published={published}
            fromRequired={Boolean(quiz.availableFrom)} untilRequired={Boolean(quiz.availableUntil)} />
        )}
        {questionPanel}
        {chatMounted && canEditContent && (
          <Suspense fallback={<QuizDockSkeleton open={chatOpen} docked={settingsDocked} onClose={closeChat} />}>
            <QuizAssistantDock quizId={serverQuizId} open={chatOpen} docked={settingsDocked} busy={busy}
              blockedReason={appendBlockedReason} onClose={closeChat} onBusyChange={setBusy} onAppendResult={onAppendResult}
              appendFeedback={feedbackInDock ? appendFeedback : null}
              readPaper={() => paper} />
          </Suspense>
        )}
      </>}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Over the sheet, as in the AI exam workspace: the document's toolbar, then what acts on the whole paper. */}
        <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b border-card-border px-3 py-1.5">
          <Button appearance="outline" size="sm" className="lg:hidden" onClick={() => setRailOpen(true)}>Danh sách câu</Button>
          <div ref={setDocToolbar} className="min-w-40 flex-1" />
          <QuizLabelRun quizId={serverQuizId} resource={quizLabels} />
          <QuizImportDialog quizId={serverQuizId} blockedReason={importBlockedReason} busy={busy} onReload={onReload} onBusyChange={setBusy} />
        </div>
        <ScrollArea aria-label={courseQuiz ? 'Nội dung bài kiểm tra' : 'Nội dung đề'} className="min-h-0 flex-1">
          <QuizSheet paper={paper} label={courseQuiz ? 'Trang giấy bài kiểm tra' : 'Trang giấy đề thi'} selectedId={activeEntry?.question.clientId}
            onSelectQuestion={selectPaperItem} chrome={sheetChrome} />
        </ScrollArea>
        <div ref={setDocStatus} className="shrink-0" />
      </div>

      <SheetOverlay isOpen={railOpen} onOpenChange={setRailOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-80! max-w-80! border-r border-card-border bg-card-background p-0">
          <SheetTitle className="sr-only">Danh sách câu hỏi</SheetTitle>
          {rail(() => setRailOpen(false))}
        </SheetContent>
      </SheetOverlay>

      {publishConfirmOpen && publishConfirmation && (
        <ConfirmDialog
          title={publishConfirmation.title}
          description={publishConfirmation.description}
          cancelLabel="Hủy"
          confirmLabel={publishConfirmation.confirmLabel}
          mobileTouchTargets
          busy={busy}
          busyLabel="Đang xuất bản..."
          onCancel={cancelPublish}
          onConfirm={() => void confirmPublish()}
        />
      )}
    </EditorFrame>
  )
}
