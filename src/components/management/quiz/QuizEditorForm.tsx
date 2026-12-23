import { lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useEditorState } from '@tiptap/react'
import { getCategories, type Category } from '../../../services/categoryService'
import type { TeacherQuizEditor } from '../../../services/teacherQuizService'
import { useMinWidth } from '../../../hooks/use-min-width'
import { useQuizAccess } from '../../../hooks/useQuizAccess'
import { usePageResource } from '../../../hooks/usePageResource'
import Button from '../../console/button'
import ConfirmDialog from '../../console/confirm-dialog'
import Notice from '../../console/notice'
import ConsoleSheet from '../../console/sheet'
import { SheetContent, SheetOverlay, SheetTitle } from '../../tailgrids/core/sheet'
import ScrollArea from '../../ui/ScrollArea'
import ExamListTab from '../ai-assistant/exam-list-tab'
import { ExamListPanel } from '../ai-assistant/WorkspaceTree'
import EditorFrame from './EditorFrame'
import ExamQuestionEditor from './ExamQuestionEditor'
import ExamQuestionRail from './ExamQuestionRail'
import ExamSettingsDialog from './ExamSettingsDialog'
import QuizDockSkeleton from './QuizDockSkeleton'
import QuizImportDialog from './QuizImportDialog'
import QuizLabelStatus from './QuizLabelStatus'
import QuizLabelsDialog from './QuizLabelsDialog'
import QuizQuestionSkill from './QuizQuestionSkill'
import QuizSectionControls from './QuizSectionControls'
import QuizSettingsDialog from './QuizSettingsDialog'
import PlacementPublishDialog from './PlacementPublishDialog'
import QuizEditorHeader from './QuizEditorHeader'
import QuizMenubar from './QuizMenubar'
import { CHOICE_TYPES, type DraftQuestion, type DraftSection } from './exam-draft'
import type { EditorCommand } from './quiz-editor-commands'
import { validateExam } from './exam-settings'
import { useEditorLayout } from './editor-layout'
import { findTagged } from '../exam-doc/exam-tags'
import { taggedAtCaret } from './exam-rail-status'
import { arriveAt, clearRequestedQuestion, OpenQuizContext, requestedQuestion, requestQuestion } from './exam-rail-open'
import QuizSheet from './paper/QuizSheet'
import QuizDocSheet, { type QuizSheetHandle } from './sheet/QuizDocSheet'
import { addPartOnSheet, addPassageOnSheet, addQuestionOnSheet, showOnSheet } from './sheet/sheet-commands'
import type { SaveState } from '../exam-doc/exam-doc-context'
import { draftQuizToPaper } from './paper/quiz-to-paper'
import { quizAssistantSheet, quizSheetForAssistant } from './quiz-assistant-draft'
import type { SheetAccess, SheetEdit } from './paper/sheet-words'
import { useQuizEditor } from './useQuizEditor'
import { useQuizLabels } from './useQuizLabels'
import { useQuizLabelRun } from './use-quiz-label-run'
import { useQuestionAreas } from './use-question-areas'

const QuizAssistantDock = lazy(() => import('./QuizAssistantDock'))

export default function QuizEditorForm({
  initial, onCancel, onSaved, onReload, appendNotice, onAssistantNotice, refreshing, refreshError, onRetryRefresh,
}: {
  initial: TeacherQuizEditor
  onCancel: () => void
  onSaved: (message: string) => void
  onReload: () => void
  appendNotice: string
  /** What the assistant could not do on the quiz (questions it could not add), shown above the sheet or in its panel. */
  onAssistantNotice: (message: string) => void
  refreshing: boolean
  refreshError: string
  onRetryRefresh: () => void
}) {
  const [layout] = useEditorLayout()
  const access = useQuizAccess()
  const [railOpen, setRailOpen] = useState(false)
  // The list beside the sheet can be put away, as the AI workspace's can; on a narrower screen it is a drawer.
  const [railHidden, setRailHidden] = useState(false)
  const railBeside = useMinWidth(1280)
  const openQuiz = useContext(OpenQuizContext)
  const [importOpen, setImportOpen] = useState(false)
  // Where the author asked to go with changes unsaved, once they confirm.
  const [leaveTo, setLeaveTo] = useState<{ go: () => void } | null>(null)
  const lastLeave = useRef<(() => void) | null>(null)
  // Where the sheet puts the exam document's toolbar and status bar, around it as in the AI exam workspace.
  const [docToolbar, setDocToolbar] = useState<HTMLDivElement | null>(null)
  const [docStatus, setDocStatus] = useState<HTMLDivElement | null>(null)
  const [docMenubar, setDocMenubar] = useState<HTMLDivElement | null>(null)
  const sheetChrome = useMemo(() => ({ toolbar: docToolbar, status: docStatus, menubar: docMenubar }), [docToolbar, docStatus, docMenubar])
  const {
    quiz, courseQuiz, kind, updateKind, settings, sections, numbered, selectedId, focusQuestion, settingsOpen, showSettings,
    chatOpen, chatMounted, closeChat, closePanel, toggleChat, error, busy, setBusy, fieldErrors, ambiguousQuestionSave,
    settingsLocked, published, canEditContent, canEditQuestions, hasUnsavedChanges, importBlockedReason,
    publishConfirmation, placementPublish, flushSheet, publishConfirmOpen, requestPublish, confirmPublish, cancelPublish,
    selectPaperItem, updateSettings, updateSection, updateQuestion, addSection, addQuestion, deleteQuestion,
    moveSection, removeSection, moveQuestion, reorderQuestion, shiftQuestion, save, adoptSaved, attachSheet,
  } = useQuizEditor(initial, onSaved, refreshing || Boolean(refreshError))
  // A draft is written freely on the sheet, as the AI assistant's documents are; its questions are read from it.
  const freeSheet = canEditContent
  const [sheetHandle, setSheetHandle] = useState<QuizSheetHandle | null>(null)
  const [sheetState, setSheetState] = useState<SaveState>('saved')
  const [labelsOpen, setLabelsOpen] = useState(false)
  const onSheetReady = useCallback((handle: QuizSheetHandle | null) => {
    setSheetHandle(handle)
    attachSheet(handle ? handle.flush : null)
  }, [attachSheet])
  const sheetEditor = sheetHandle?.editor ?? null
  // The question the caret is in is lit in the list, as in the AI workspace's outline.
  const caretId = useEditorState({ editor: sheetEditor, selector: () => (sheetEditor && !sheetEditor.isDestroyed ? taggedAtCaret(sheetEditor) : null) })
  // The sheet's scrolling area, and the place in it where the assistant's "Theo dõi AI đang viết" button stays in view.
  const sheetScroller = useRef<HTMLDivElement>(null)
  const [writingSlot, setWritingSlot] = useState<HTMLDivElement | null>(null)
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
  const labelRun = useQuizLabelRun(serverQuizId, quizLabels)
  const areas = useQuestionAreas(serverQuizId, quizLabels, placementPublish)
  // A save may queue the labelling job (new or edited words), so the label view is read again to follow it.
  function adoptSavedSheet(saved: TeacherQuizEditor) {
    adoptSaved(saved)
    if (placementPublish) quizLabels.reloadInBackground()
  }
  const paper = useMemo(
    () => draftQuizToPaper(initial, sections, settings.title, Number(settings.duration) || null),
    [initial, sections, settings.title, settings.duration],
  )
  // The assistant reads the quiz as its sheet prints it: every line, not only the questions.
  const readSheet = () => sheetEditor && !sheetEditor.isDestroyed ? quizSheetForAssistant(sheetEditor.state.doc) : quizAssistantSheet(paper)
  // Questions go into a draft that has no attempts yet; other unsaved settings do not stop them.
  const landBlockedReason = published || settingsLocked ? 'Chỉ thêm câu vào bản nháp chưa có lượt làm.'
    : ambiguousQuestionSave ? 'Tải lại bài để xác nhận kết quả lưu trước khi thêm câu.' : ''
  // An exam may go out as a placement test, which is analysed by subject: every exam question can carry one.
  const categories = usePageResource(() => courseQuiz ? Promise.resolve([] as Category[]) : getCategories(), [courseQuiz])
  const categoryOptions = (categories.data ?? []).filter((category) => category.active).map((category) => ({ id: category.id, label: category.name }))
  const activeEntry = numbered.find((entry) => entry.question.clientId === selectedId)
    ?? numbered.find((entry) => entry.section.clientId === selectedId)
  const activeSection = activeEntry?.section ?? sections.find((section) => section.clientId === selectedId) ?? sections[0] ?? null
  const railSelectedId = activeEntry ? activeEntry.question.clientId : selectedId
  // Each action once, with its rule: the header's buttons and the menus read the same objects.
  const working = busy && !refreshError
  const back: EditorCommand = {
    label: courseQuiz ? 'Quay lại danh sách quiz' : 'Quay lại danh sách đề thi',
    disabled: busy,
    // Saving is in the Tệp menu, so leaving with changes asks first; the sheet saves what it holds before it goes.
    run: () => leave(onCancel),
  }
  function leave(go: () => void) {
    if (hasUnsavedChanges && !published) {
      setLeaveTo({ go })
      return
    }
    if (!freeSheet || !sheetHandle) {
      go()
      return
    }
    // Asked to go elsewhere while the sheet is being saved: only the last place counts.
    lastLeave.current = go
    void sheetHandle.flush().then((saved) => {
      if (lastLeave.current !== go) return
      if (saved) go()
      else setLeaveTo({ go })
    })
  }
  /** The labels belong to the saved questions, so the sheet is saved before they are shown. */
  async function openLabels() {
    if (freeSheet && sheetHandle && !(await sheetHandle.flush())) return
    setLabelsOpen(true)
  }
  const settingsCommand: EditorCommand = { label: 'Thiết lập', disabled: busy, run: () => showSettings(true) }
  const saveCommand: EditorCommand = {
    label: working ? 'Đang lưu...' : 'Lưu thay đổi',
    disabled: busy || published || ambiguousQuestionSave,
    run: () => void save(false),
  }
  const publishCommand: EditorCommand | null = quiz.status === 'ARCHIVED' ? null : {
    label: working ? 'Đang xử lý...' : 'Lưu và xuất bản',
    disabled: busy || settingsLocked || published || ambiguousQuestionSave,
    run: requestPublish,
  }
  const labels: EditorCommand = { label: 'Gắn micro skill', disabled: busy || ambiguousQuestionSave, run: () => void openLabels() }
  const labelling: EditorCommand = { label: labelRun.label, disabled: labelRun.disabled, run: labelRun.run }
  const importFile: EditorCommand | null = access.canWrite ? {
    label: 'Nhập câu hỏi từ file',
    disabled: busy || Boolean(importBlockedReason),
    hint: importBlockedReason || undefined,
    run: () => setImportOpen(true),
  } : null
  const chat = canEditContent ? { open: chatOpen, toggle: toggleChat, disabled: busy } : null
  const saveState: SaveState | null = published ? null : working ? 'saving'
    : freeSheet && sheetState !== 'saved' ? sheetState : hasUnsavedChanges ? 'unsaved' : 'saved'

  // Ctrl+S saves, as the Tệp menu says. The handler is read through a ref so the listener is bound once.
  const saveShortcut = useRef(saveCommand)
  useEffect(() => { saveShortcut.current = saveCommand })
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 's') return
      event.preventDefault()
      if (!saveShortcut.current.disabled) saveShortcut.current.run()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  const editableSections = sections.filter((section) => !section.unassigned)

  // Opened at one of its questions from a list of exams: the sheet goes there once it holds the question.
  const [askedFor] = useState(() => requestedQuestion(initial.quiz.id))
  const [answered, setAnswered] = useState(false)
  useEffect(clearRequestedQuestion, [])
  if (askedFor && !answered && !freeSheet) {
    setAnswered(true)
    if (numbered.some(({ question }) => question.clientId === askedFor)) selectPaperItem(askedFor)
  }
  const shownOnSheet = useRef(false)
  useEffect(() => {
    if (!askedFor || !sheetEditor || shownOnSheet.current || findTagged(sheetEditor.state.doc, 'examItem', askedFor) === null) return
    shownOnSheet.current = true
    showOnSheet(sheetEditor, askedFor)
  }, [askedFor, sheetEditor])
  const sheetReady = !freeSheet || Boolean(sheetEditor)
  useEffect(() => {
    if (askedFor && sheetReady && sheetScroller.current) return arriveAt(sheetScroller.current, askedFor)
  }, [askedFor, sheetReady])

  /** Words typed over a question on the sheet go into the draft, as the question's panel would put them. */
  function editOnSheet(id: string, change: SheetEdit) {
    const entry = numbered.find(({ question }) => question.clientId === id)
    if (!entry || !entry.question.editable) return
    const update: Partial<DraftQuestion> = {}
    if (change.prompt !== null) update.questionText = change.prompt
    if (change.options.size > 0) {
      update.options = entry.question.options.map((option, index) => {
        const typed = change.options.get(index)
        return typed === undefined ? option : { ...option, text: typed }
      })
    }
    updateQuestion(entry.section.clientId, id, update)
  }
  /** The stem of a question that may be changed, and its options where the panel lets them be written too. */
  function sheetAccess(id: string): SheetAccess {
    const question = numbered.find((entry) => entry.question.clientId === id)?.question
    const stem = Boolean(question?.editable)
    return { stem, options: stem && question !== undefined && CHOICE_TYPES.includes(question.questionType) }
  }
  const sheetEditing = canEditContent ? { canEdit: sheetAccess, onEdit: editOnSheet, paused: busy } : undefined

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

  // In the drawer every choice also closes it, so the question it leads to is in view. Over a sheet written freely the
  // list is its outline: a choice shows the question on the sheet, and new questions and parts are written there.
  const questionList = (afterChoice?: () => void) => freeSheet ? (
    <ExamQuestionRail sections={sections} selectedId={caretId} canEditStructure={Boolean(sheetEditor)} busy={busy} areas={areas}
      onSelect={(clientId) => { if (sheetEditor) showOnSheet(sheetEditor, clientId); afterChoice?.() }}
      onAddQuestion={(sectionId) => {
        if (sheetEditor) addQuestionOnSheet(sheetEditor, sections.find((section) => section.clientId === sectionId)?.unassigned ? null : sectionId)
        afterChoice?.()
      }}
      onAddSection={() => { if (sheetEditor) addPartOnSheet(sheetEditor); afterChoice?.() }} />
  ) : (
    <ExamQuestionRail sections={sections} selectedId={railSelectedId} canEditStructure={canEditQuestions} busy={busy} areas={areas}
      onSelect={(clientId) => { selectPaperItem(clientId); afterChoice?.() }}
      onAddQuestion={(sectionId) => { addQuestion(sectionId); afterChoice?.() }}
      onReorderQuestion={courseQuiz ? reorderQuestion : undefined}
      onShiftQuestion={courseQuiz ? shiftQuestion : undefined}
      onAddSection={() => { addSection(); afterChoice?.() }} />
  )
  /** The left panel: every quiz (or exam) of the console, the open one with its questions. */
  const rail = (chrome: { onCollapse?: () => void; onClose?: () => void; className: string; style?: CSSProperties }) => (
    <ExamListPanel title={courseQuiz ? 'Bài kiểm tra' : 'Đề thi'} {...chrome}>
      <ExamListTab course={courseQuiz} disabled={busy || !openQuiz}
        current={{ id: serverQuizId, title: quiz.title, status: quiz.status, questions: questionList(chrome.onClose) }}
        onOpen={(id, questionId) => {
          // A drawer closes first: what leaving asks shows over the sheet.
          chrome.onClose?.()
          leave(() => {
            requestQuestion(id, questionId)
            openQuiz?.(id)
          })
        }} />
    </ExamListPanel>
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
  const questionPanel = !freeSheet && selectedId && (activeEntry || sectionIsEditable) && (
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
      header={(
        <QuizEditorHeader layout={layout} title={quiz.title} status={quiz.status} saveState={saveState} back={back}
          menubarRef={setDocMenubar} chat={chat}
          leave={ambiguousQuestionSave ? { ...back, label: 'Quay về danh sách' } : null} />
      )}
      notices={(error || ambiguousQuestionSave || (!feedbackInDock && appendFeedback)) && <>
        {error && <Notice tone="danger" role="alert" className="font-medium">{error}</Notice>}
        {!feedbackInDock && appendFeedback}
        {ambiguousQuestionSave && (
          <Notice tone="warning" role="alert" aria-live="assertive">
            Máy chủ có thể đã nhận một phần thay đổi câu hỏi nhưng phản hồi bị gián đoạn. Không gửi lại từ biểu mẫu này. Hãy quay về danh sách và mở lại đề để kiểm tra.
          </Notice>
        )}
      </>}
      rail={railBeside && !railHidden ? (chrome) => rail({ onCollapse: () => setRailHidden(true), ...chrome }) : undefined}
      onShowRail={() => { if (railBeside) setRailHidden(false); else setRailOpen(true) }}
      // Over the sheet, as in the AI exam workspace: the document's toolbar.
      toolbar={<div ref={setDocToolbar} className="min-h-8" />}
      footer={<div ref={setDocStatus} className="shrink-0" />}
      aside={<>
        {courseQuiz ? (
          <QuizSettingsDialog open={settingsOpen} onClose={() => showSettings(false)} quiz={quiz}
            values={{ title: settings.title, duration: settings.duration, attempts: settings.maxAttempts, passingPercentage: settings.passingPercentage, showAnswers: settings.showAnswers }}
            onChange={(key, value) => updateSettings(key === 'attempts' ? 'maxAttempts' : key, value)}
            fieldErrors={fieldErrors} nameDisabled={busy || published || ambiguousQuestionSave}
            rulesDisabled={busy || published || settingsLocked || ambiguousQuestionSave} locked={settingsLocked} />
        ) : (
          <ExamSettingsDialog open={settingsOpen} onClose={() => showSettings(false)} kind={kind} onKindChange={updateKind} settings={settings}
            onChange={updateSettings} courseName={quiz.courseTitle ?? ''} lessonName={quiz.lessonTitle ?? ''}
            error={error && error === validateExam(settings, kind, quiz) ? error : ''}
            nameDisabled={published || busy} rulesDisabled={published || settingsLocked || ambiguousQuestionSave || busy} locked={settingsLocked} published={published}
            fromRequired={Boolean(quiz.availableFrom)} untilRequired={Boolean(quiz.availableUntil)} />
        )}
        {questionPanel}
        {chatMounted && canEditContent && (
          <Suspense fallback={<QuizDockSkeleton open={chatOpen} docked={settingsDocked} onClose={closeChat} />}>
            <QuizAssistantDock quizId={serverQuizId} open={chatOpen} docked={settingsDocked} busy={busy}
              blockedReason={landBlockedReason} onClose={closeChat} onNotice={onAssistantNotice}
              feedback={feedbackInDock ? appendFeedback : null} sheet={sheetHandle} scroller={sheetScroller}
              writingSlot={writingSlot} readSheet={readSheet} />
          </Suspense>
        )}
      </>}
    >
      <ScrollArea ref={sheetScroller} aria-label={courseQuiz ? 'Nội dung bài kiểm tra' : 'Nội dung đề'} className="min-h-0 flex-1">
        {freeSheet ? (
          <QuizDocSheet quizId={serverQuizId} saved={initial} label={courseQuiz ? 'Trang giấy bài kiểm tra' : 'Trang giấy đề thi'}
            chrome={sheetChrome} status={<QuizLabelStatus run={labelRun} />} onSaved={adoptSavedSheet} onReady={onSheetReady}
            onStateChange={setSheetState}
            menubar={<QuizMenubar save={saveCommand} publish={publishCommand} settings={settingsCommand} labelling={labelling} labels={labels}
              importFile={importFile} back={back} chat={chat}
              sheet={{
                question: () => { if (sheetEditor) addQuestionOnSheet(sheetEditor, null) },
                part: () => { if (sheetEditor) addPartOnSheet(sheetEditor) },
                passage: () => { if (sheetEditor) addPassageOnSheet(sheetEditor) },
              }} />} />
        ) : (
          <QuizSheet paper={paper} label={courseQuiz ? 'Trang giấy bài kiểm tra' : 'Trang giấy đề thi'} selectedId={activeEntry?.question.clientId}
            onSelectQuestion={selectPaperItem} chrome={sheetChrome} status={<QuizLabelStatus run={labelRun} />} editing={sheetEditing}
            menubar={<QuizMenubar save={saveCommand} publish={publishCommand} settings={settingsCommand} labelling={labelling} labels={labels}
              importFile={importFile} back={back} chat={chat} />} />
        )}
        <div ref={setWritingSlot} className="pointer-events-none sticky bottom-0 z-20 pb-5 empty:hidden" />
      </ScrollArea>

      <SheetOverlay isOpen={railOpen} onOpenChange={setRailOpen}>
        <SheetContent side="left" showCloseButton={false}
          className="w-[min(280px,85vw)]! min-w-0! max-w-[85vw]! gap-0 border-r border-card-border bg-card-background p-0 sm:max-w-[85vw]!">
          <SheetTitle className="sr-only">{courseQuiz ? 'Bài kiểm tra' : 'Đề thi'}</SheetTitle>
          {rail({ onClose: () => setRailOpen(false), className: 'flex h-full w-full' })}
        </SheetContent>
      </SheetOverlay>

      <QuizImportDialog quizId={serverQuizId} open={importOpen} onClose={() => setImportOpen(false)} onReload={onReload} onBusyChange={setBusy}
        beforeImport={freeSheet && sheetHandle ? async () => (await sheetHandle.flush()) !== null : undefined} />

      {labelsOpen && (
        <QuizLabelsDialog quizId={serverQuizId} title={settings.title} onClose={() => {
          setLabelsOpen(false)
          quizLabels.reloadInBackground()
        }} />
      )}

      {leaveTo && (
        <ConfirmDialog
          title="Rời trang khi chưa lưu?"
          description="Các thay đổi chưa lưu sẽ mất."
          cancelLabel="Ở lại"
          confirmLabel="Rời trang"
          mobileTouchTargets
          onCancel={() => setLeaveTo(null)}
          onConfirm={leaveTo.go}
        />
      )}

      {publishConfirmOpen && placementPublish && (
        <PlacementPublishDialog quizId={serverQuizId} beforeRead={freeSheet ? flushSheet : undefined}
          note={publishConfirmation?.description} busy={busy} onCancel={cancelPublish} onConfirm={() => void confirmPublish()} />
      )}
      {publishConfirmOpen && !placementPublish && publishConfirmation && (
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
