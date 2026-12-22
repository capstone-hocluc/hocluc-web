import { signIn } from './support/sign-in'
import { expect, type Page } from '@playwright/test'
import type { UserRole } from '../../src/services/userService'
import type { TeacherQuizRecord, TeacherQuizQuestion, TeacherQuizType, TeacherQuizSection, QuizSheetSave, TeacherQuizSectionSpec,
  TeacherQuizEditor, SaveTeacherQuestionRequest } from '../../src/services/teacherQuizService'

export const QUIZ_IDS = {
  user: '40000000-0000-0000-0000-000000000001',
  course: '10000000-0000-0000-0000-000000000001',
  otherCourse: '10000000-0000-0000-0000-000000000002',
  chapter: '20000000-0000-0000-0000-000000000001',
  lesson: '30000000-0000-0000-0000-000000000001',
  nextLesson: '30000000-0000-0000-0000-000000000002',
  otherChapter: '20000000-0000-0000-0000-000000000002',
  quiz: '50000000-0000-0000-0000-000000000001',
  exam: '50000000-0000-0000-0000-000000000002',
  otherQuiz: '50000000-0000-0000-0000-000000000003',
  question: '60000000-0000-0000-0000-000000000001',
  attempt: '70000000-0000-0000-0000-000000000001',
}
const stamp = '2026-10-17T00:00:00Z'
export const quizToken = (role: UserRole) => `fixture.${Buffer.from(JSON.stringify({
  // AuthServiceImpl.issueTokens signs authorities (ROLE_STAFF), not profile enums (STAFF).
  sub: QUIZ_IDS.user, role: `ROLE_${role}`, exp: 4102444800,
})).toString('base64url')}.fixture`
const record = (id: string, title: string, type: TeacherQuizType, courseId = QUIZ_IDS.course): TeacherQuizRecord => ({
  id, title, type, courseId, courseTitle: 'Khóa được phân công', status: 'DRAFT',
  description: null, chapterId: QUIZ_IDS.chapter, chapterTitle: 'Chương nháp',
  lessonId: type === 'QUICK' ? QUIZ_IDS.lesson : null, lessonTitle: type === 'QUICK' ? 'Bài nháp' : null,
  durationMinutes: 30, maxAttempts: 2, passingPercentage: 60, showAnswers: false,
  availableFrom: null, availableUntil: null, practiceAllowed: true, totalMarks: null, marksSum: null,
  questionCount: 1, missingAnswerCount: 0, needsReviewCount: 0,
  attemptCount: 0, locked: false, publishProblems: [], createdById: QUIZ_IDS.user,
  createdAt: stamp, updatedAt: stamp,
})
const question = (): TeacherQuizQuestion => ({
  id: QUIZ_IDS.question, sequence: 1, sectionId: null, groupId: null,
  questionText: 'Câu hỏi được phân công', questionType: 'SINGLE_CHOICE',
  categoryId: null, categoryName: null, explanation: 'Giải thích được phép đọc', imageUrl: null,
  sourcePage: null, marks: 1, marksFixed: false, needsReview: false, reviewNote: null, correctLabels: 'A',
  options: ['A', 'B'].map((label, index) => ({ id: `option-${label}`, label, sequence: index + 1, text: `Lựa chọn ${label}`, correct: index === 0 })),
})

/** Browser tests with BE-shaped, fail-closed fixtures; never a live BE authorization test. */
export async function installQuizFixture(page: Page, role: UserRole, { authenticated = true, trackLessonProgress = false } = {}) {
  const state = {
    role, sessionToken: quizToken(role), deniedQuiz: '', denyNextWrite: false, denyNextOrder: false, nextQuestion: 2,
    denyWriteStatus: 403, denyWriteMessage: 'Không có quyền ghi quiz.',
    requests: [] as Array<{ method: string; path: string; query: string; body: Record<string, unknown>; role: string }>,
    unmatched: [] as string[], pageErrors: [] as string[],
    quizzes: [record(QUIZ_IDS.quiz, 'Quiz được giao', 'QUICK'), record(QUIZ_IDS.exam, 'Đề thi được giao', 'EXAM'),
      record(QUIZ_IDS.otherQuiz, 'Quiz ngoài phân công', 'QUICK', QUIZ_IDS.otherCourse)],
    questions: [question()],
    sections: [] as TeacherQuizSection[],
    /** Passages several questions read from. */
    groups: [] as TeacherQuizEditor['groups'],
    /** Each draft's free sheet as last saved, by quiz id; none until the editor first writes it. */
    sheets: {} as Record<string, { content: Record<string, unknown>; version: number }>,
    nextSection: 1, nextGroup: 1,
    activeStudentQuizId: QUIZ_IDS.quiz,
    writeGate: null as Promise<void> | null,
    studentStatus: 'IN_PROGRESS', studentOption: '', studentLockReason: null as string | null,
    studentShowAnswers: true, studentAnswerFailures: 0, studentDeadline: '2100-01-01T00:00:00Z',
    completedLessons: new Set<string>(), studentEarnedToday: false,
  }
  const lessonIds = trackLessonProgress ? [QUIZ_IDS.lesson, QUIZ_IDS.nextLesson] : [QUIZ_IDS.lesson]
  const lessonTitle = (id: string) => id === QUIZ_IDS.lesson ? 'Bài học Student' : 'Bài học tiếp theo'
  const chapterCompleted = () => lessonIds.every(id => state.completedLessons.has(id))
  const progressOf = (lessonId: string) => {
    const completed = state.completedLessons.has(lessonId)
    return { lessonId, status: completed ? 'COMPLETED' : 'IN_PROGRESS', progressPercentage: completed ? 100 : 0,
      watchDurationSeconds: 0, sectionCourseId: QUIZ_IDS.otherCourse, chapterCompleted: chapterCompleted() }
  }
  const lessonQuizzes = (lessonId: string) => {
    if (!trackLessonProgress) return [state.quizzes[0]]
    if (lessonId !== QUIZ_IDS.lesson) return []
    const locked = !state.completedLessons.has(lessonId)
    return [{ ...state.quizzes[0], type: 'LESSON', locked, lockReason: locked ? 'LESSON_NOT_COMPLETED' : null }]
  }
  page.on('pageerror', error => state.pageErrors.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), path = url.pathname
    if (!path.startsWith('/api/')) {
      if (url.origin === 'http://127.0.0.1:5192') return route.continue()
      if (['xhr', 'fetch'].includes(request.resourceType())) state.unmatched.push(request.url())
      return route.abort('blockedbyclient')
    }
    const method = request.method(), body = request.postDataJSON() ?? {}
    const auth = request.headers()['authorization']?.split(' ')[1]
    let activeRole = ''
    try { activeRole = JSON.parse(Buffer.from(auth!.split('.')[1], 'base64url').toString()).role.replace(/^ROLE_/, '') } catch { /* rejected below */ }
    state.requests.push({ method, path, query: url.search, body, role: activeRole })
    const answer = (data: unknown, status = 200, message = 'OK') => route.fulfill({ status, contentType: 'application/json',
      headers: path.startsWith('/api/v1/auth/') ? { 'access-control-allow-origin': 'http://127.0.0.1:5192', 'access-control-allow-credentials': 'true' } : undefined,
      body: JSON.stringify({ success: status < 400, status, data, message }) })
    if (path === '/api/v1/auth/refresh') return answer(null, 401, 'No refresh cookie')
    if (path === '/api/v1/auth/logout') return answer(null)
    // The teacher console stays locked until the required documents are in: the fixture teacher has them all.
    if (path === '/api/v1/teacher/documents' && method === 'GET') {
      return answer({ teacherId: 'fixture-teacher', types: [], documents: [], complete: true, missingTypes: [] })
    }
    if (path === '/api/v1/free-exams') return answer(state.quizzes.filter(q => q.type === 'PLACEMENT' && q.status === 'PUBLISHED')
      .sort((a, b) => Date.parse(b.createdAt!) - Date.parse(a.createdAt!)).map(q => ({
        id: q.id, title: q.title, description: q.description, courseId: q.courseId, courseTitle: q.courseTitle,
        durationMinutes: q.durationMinutes, questionCount: q.questionCount, maxAttempts: q.maxAttempts,
        practiceAllowed: q.practiceAllowed, publishedAt: q.createdAt, availableFrom: q.availableFrom, availableUntil: q.availableUntil,
        attemptsUsed: activeRole === 'STUDENT' ? 0 : null, bestPercentage: null, locked: activeRole === 'STUDENT' ? false : null,
        lockReason: null, inProgressAttemptId: null,
      })))
    if (path === '/api/v1/courses/main') return answer([])
    // The study page asks whether the student may review the course; not yet in these tests.
    if (/^\/api\/v1\/courses\/[^/]+\/reviews\/summary$/.test(path)) return answer({
      averageRating: null, reviewCount: 0, distribution: [0, 0, 0, 0, 0], eligibility: 'NO_LESSON_COMPLETED', mine: null,
    })
    if (/^\/api\/v1\/courses\/[^/]+\/competency$/.test(path)) return answer({
      courseId: path.split('/').at(-2), courseTitle: 'Khóa Student', studentId: QUIZ_IDS.user,
      examCount: 0, totalQuestions: 0, correctCount: 0, wrongCount: 0, score: null, maxScore: null,
      overallPercentage: null, timeSpentSeconds: 0, level: null, weakCategoryId: null, weakCategoryName: null,
      strongCategoryId: null, strongCategoryName: null, categories: [], exams: [], pendingExams: [],
    })
    if (path === '/api/v1/notifications/unread-count') return answer({ unread: 0 })
    // No live notifications here: an empty answer stops the bell from following them.
    if (path === '/api/v1/notifications/stream') return route.fulfill({ status: 204 })
    if (path === '/api/v1/availability-rounds/mine' && method === 'GET') return answer([])
    if (path === '/api/v1/live-classes' && method === 'GET') return answer([])
    if (path === '/api/v1/teacher/zoom' && method === 'GET') {
      return answer({ connected: false, zoomEmail: null, planType: null, zoomEnabled: false, status: null, lastError: null })
    }
    // Every student page shows the star balance and the streak in its top bar.
    if (path === '/api/v1/credits/me') {
      const earned = Number(state.studentEarnedToday)
      return answer({ available: earned, bonus: earned, paid: 0, held: 0 })
    }
    if (path === '/api/v1/credits/streak') {
      const earned = Number(state.studentEarnedToday)
      return answer({ current: earned, longest: earned, doneToday: state.studentEarnedToday, freezesAvailable: 0, maxFreezes: 2, freezePrice: 10, today: '2026-11-05', days: [] })
    }
    if (path === '/api/v1/credits/packs') return answer([])
    if (path === '/api/v1/credits/me/history') {
      const content = state.studentEarnedToday ? [{ id: 'reward', type: 'EARN_STREAK', amount: 1, balanceAfter: 1, createdAt: stamp }] : []
      return answer({ content, last: true })
    }
    if (path === '/api/v1/users/profiles') return answer({ id: QUIZ_IDS.user, role: activeRole,
      displayName: 'Quiz QA', firstName: 'Quiz', lastName: 'QA',
      email: 'quiz@example.invalid', status: 'ACTIVE', emailVerified: true, studentProfile: null })
    if (activeRole === 'STUDENT' && method === 'GET') {
      if (path === `/api/v1/courses/${QUIZ_IDS.course}/study`) {
        const completed = state.completedLessons.size
        const percent = completed / lessonIds.length * 100
        const chapterQuizzes = trackLessonProgress ? [{ ...record(QUIZ_IDS.otherQuiz, 'Quiz cuối chương', 'CHAPTER'),
          locked: !chapterCompleted(), lockReason: chapterCompleted() ? null : 'CHAPTER_NOT_COMPLETED' }] : []
        return answer({ courseId: QUIZ_IDS.course, title: 'Khóa học Student', courseType: 'MAIN',
          totalLessons: lessonIds.length, completedLessons: completed, progressPercentage: percent,
          continueLessonId: lessonIds.find(id => !state.completedLessons.has(id)) ?? null,
          continueSectionCourseId: QUIZ_IDS.otherCourse,
          phases: [{ id: null, sequence: 1, gifts: [], sections: [{ sectionCourseId: QUIZ_IDS.otherCourse, title: 'Nội dung khóa',
            sequence: 1, lessonCount: lessonIds.length, completedLessonCount: completed, progressPercentage: percent,
            chapters: [{ id: QUIZ_IDS.chapter, title: 'Chương học', sequence: 1, lessonCount: lessonIds.length,
              completedLessonCount: completed, completed: chapterCompleted(), quizzes: chapterQuizzes,
              lessons: lessonIds.map((id, index) => ({ id, title: lessonTitle(id), contentType: 'TEXT', sequence: index + 1,
                status: progressOf(id).status, quizzes: lessonQuizzes(id) })) }] }] }] })
      }
      if (path === `/api/v1/courses/${QUIZ_IDS.course}/exams`) return answer([state.quizzes[1]])
      const lessonId = lessonIds.find(id => path === `/api/v1/lessons/${id}`)
      if (lessonId) {
        return answer({ id: lessonId, title: lessonTitle(lessonId), sectionCourseId: QUIZ_IDS.otherCourse,
          sectionCourseTitle: 'Khóa học Student', contentType: 'TEXT', content: 'Nội dung học', owned: true,
          progress: progressOf(lessonId), quizzes: lessonQuizzes(lessonId) })
      }
    }
    if (activeRole === 'STUDENT' && method === 'PUT') {
      const lessonId = lessonIds.find(id => path === `/api/v1/lessons/${id}/progress`)
      if (lessonId) {
        if (body.completed) {
          state.completedLessons.add(lessonId)
          state.studentEarnedToday = true
        }
        return answer(progressOf(lessonId))
      }
    }
    if (activeRole === 'STUDENT' && path.startsWith('/api/v1/assessments/')) {
      // The server has no aggregate competency yet and answers 404; the screen then works it out from the free exams.
      if (path === '/api/v1/assessments/competency/me') return answer(null, 404, 'No static resource api/v1/assessments/competency/me.')
      const placement = state.quizzes.filter(q => q.type === 'PLACEMENT' && q.status === 'PUBLISHED')
        .sort((a,b) => Date.parse(b.createdAt!) - Date.parse(a.createdAt!))[0]
      if (path === '/api/v1/assessments/placement') return placement ? answer({ ...placement,
        questions: state.questions.map(q => ({ ...q, options: q.options.map(o => ({ ...o, optionText: o.text })) })) }) : answer(null, 404, 'No placement quiz has been published yet.')
      if (path === '/api/v1/assessments/placement/attempts/me') return answer(state.studentStatus === 'GRADED' ? [{ attemptId: QUIZ_IDS.attempt, status: 'GRADED', mode: 'EXAM', attemptNumber: 1, percentage: 100, startedAt: stamp, submittedAt: stamp }] : [])
      if (path === '/api/v1/assessments/results/me') return answer({ id: 'result-fixture', totalQuestions: state.questions.length, correctCount: state.questions.length,
        wrongCount: 0, score: state.questions.length, overallPercentage: 100, timeSpentSeconds: 60, level: 'ADVANCED',
        categories: state.questions.some(q => q.categoryId) ? [{ categoryId: 'category-1', categoryName: 'Toán', correctCount: 1, wrongCount: 0, totalCount: 1, score: 1, percentage: 100 }] : [],
        weakCategoryName: null, strongCategoryName: null })
      if (path.endsWith('/answers')) {
        if (state.studentAnswerFailures > 0) {
          state.studentAnswerFailures--
          return answer(null, 503, 'Không thể lưu đáp án.')
        }
        state.studentOption = body.selectedOptionId as string
        return answer(null)
      }
      if (path.endsWith('/submit')) {
        state.studentStatus = 'GRADED'
        if (state.studentOption && state.activeStudentQuizId !== placement?.id) state.studentEarnedToday = true
        return answer({ attemptId: QUIZ_IDS.attempt, percentage: 100 })
      }
      if (path.endsWith('/review')) {
        if (!state.studentShowAnswers) return answer(null, 409, 'This quiz does not reveal its answer key.')
        return answer({ attemptId: QUIZ_IDS.attempt, quizId: state.activeStudentQuizId, quizTitle: 'Quiz Student', totalQuestions: 1, correctCount: 1, overallPercentage: 100,
          questions: [{ questionId: QUIZ_IDS.question, sequence: 1, questionText: 'Câu hỏi Student', explanation: 'Giải thích đáp án Student',
            answered: true, correct: true, selectedOptionId: 'option-A', options: [{ optionId: 'option-A', optionText: 'Đáp án Student', correct: true, sequence: 1 }] }] })
      }
      if (path.endsWith('/attempts') && method === 'POST') {
        if (path.includes('/placement/') && !placement) return answer(null, 404, 'No placement quiz has been published yet.')
        state.activeStudentQuizId = path.includes('/placement/') ? placement.id : path.split('/').at(-2)!
        return answer({ attemptId: QUIZ_IDS.attempt, quizId: state.activeStudentQuizId, resumed: false, deadlineAt: state.studentDeadline })
      }
      if (path.includes('/attempts/')) return answer({ attemptId: QUIZ_IDS.attempt, quizId: state.activeStudentQuizId, status: state.studentStatus,
        attemptNumber: 1, startedAt: stamp, deadlineAt: state.studentDeadline, remainingSeconds: 1800,
        totalQuestions: 1, answeredCount: state.studentOption ? 1 : 0,
        answers: state.studentOption ? [{ questionId: QUIZ_IDS.question, selectedOptionId: state.studentOption }] : [] })
      const quiz = state.quizzes.find(item => path.endsWith(`/quizzes/${item.id}`)) ?? state.quizzes[0]
      return answer({ ...quiz, title: 'Quiz Student', sectionCourseId: quiz.courseId,
        locked: Boolean(state.studentLockReason), lockReason: state.studentLockReason, attemptsUsed: 0,
        showAnswers: state.studentShowAnswers, inProgressAttemptId: null,
        attempts: state.studentStatus === 'GRADED' ? [{ attemptId: QUIZ_IDS.attempt, status: 'GRADED', mode: 'EXAM', attemptNumber: 1,
          score: state.studentOption ? 1 : 0, maxScore: 1, percentage: state.studentOption ? 100 : 0, startedAt: stamp, submittedAt: stamp }] : [],
        questions: [{ id: QUIZ_IDS.question,
          questionText: 'Câu hỏi Student', questionType: 'SINGLE_CHOICE', sequence: 1, imageUrl: null,
          options: [{ id: 'option-A', optionText: 'Đáp án Student', sequence: 1 }] }] })
    }
    if (activeRole === 'STUDENT' && path === '/api/v1/courses/main/suggested') return answer([])
    const writer = ['ADMINISTRATOR', 'STAFF', 'MANAGER'].includes(activeRole)
    if (!writer && activeRole !== 'TEACHER') return answer(null, 403, 'Forbidden')
    if (method !== 'GET') {
      if (!writer || state.denyNextWrite) { state.denyNextWrite = false; return answer(null, writer ? state.denyWriteStatus : 403, state.denyWriteMessage) }
      if (state.writeGate) await state.writeGate
    }
    const course = (id: string) => ({ id, title: id === QUIZ_IDS.course ? 'Khóa được phân công' : 'Khóa nháp ngoài phân công',
      courseType: 'MAIN', status: 'DRAFT', phases: [], sections: [], instructors: [], paid: false, price: 0, updatedAt: stamp })
    if (path === '/api/v1/categories') return answer([{ id: 'category-1', name: 'Toán', active: true, parentId: null, sortOrder: 1 }])
    if (path === '/api/v1/admin/courses') return answer({
      content: (writer ? [QUIZ_IDS.course, QUIZ_IDS.otherCourse] : [QUIZ_IDS.course]).map(course),
      pageNumber: 0, pageSize: 100, totalPages: 1, totalElements: writer ? 2 : 1, isLast: true,
    })
    const courseMatch = path.match(/^\/api\/v1\/admin\/courses\/([^/]+)$/)
    if (courseMatch) return !writer && courseMatch[1] !== QUIZ_IDS.course ? answer(null, 403, 'Not assigned') : answer(course(courseMatch[1]))
    if (path.endsWith('/content-sections')) return answer([])
    if (path === `/api/v1/courses/${QUIZ_IDS.course}/chapters`) return answer([{ id: QUIZ_IDS.chapter,
      courseId: QUIZ_IDS.course, title: 'Chương nháp', published: false, sequence: 1, updatedAt: stamp, sectionId: null },
      { id: QUIZ_IDS.otherChapter, courseId: QUIZ_IDS.course, title: 'Chương chưa có bài', published: false, sequence: 2, updatedAt: stamp, sectionId: null }])
    if (path === `/api/v1/courses/${QUIZ_IDS.otherCourse}/chapters`) return answer([])
    if (path === `/api/v1/chapters/${QUIZ_IDS.otherChapter}/lessons`) return answer([])
    if (path === `/api/v1/chapters/${QUIZ_IDS.chapter}/lessons`) return answer([{ id: QUIZ_IDS.lesson,
      chapterId: QUIZ_IDS.chapter, title: 'Bài nháp', published: false, sequence: 1, updatedAt: stamp, contentType: 'TEXT' }])
    if (path === '/api/v1/teacher/quizzes' && method === 'GET') return answer(state.quizzes.filter(q =>
      (writer || q.courseId === QUIZ_IDS.course) && (!url.searchParams.get('courseId') || q.courseId === url.searchParams.get('courseId'))))
    if (path === '/api/v1/teacher/quizzes' && method === 'POST') {
      if (['QUICK', 'LESSON'].includes(body.type) && (body.lessonId !== QUIZ_IDS.lesson || body.chapterId || body.courseId)) return answer(null, 400, 'Invalid lesson target')
      if (body.type === 'CHAPTER' && (![QUIZ_IDS.chapter, QUIZ_IDS.otherChapter].includes(body.chapterId) || body.lessonId || body.courseId)) return answer(null, 400, 'Invalid chapter target')
      const created = { ...record('50000000-0000-0000-0000-000000000004', body.title as string, body.type as TeacherQuizType), ...body }
      if (body.type === 'PLACEMENT') {
        Object.assign(created, { courseId: null, courseTitle: null, chapterId: null, chapterTitle: null, lessonId: null, lessonTitle: null,
          passingPercentage: null, showAnswers: false, practiceAllowed: false, questionCount: 0, createdAt: '2026-10-20T00:00:00Z' })
        state.questions = []; state.sections = []
      }
      if (body.type === 'LESSON') { created.lessonId = QUIZ_IDS.lesson; created.lessonTitle = 'Bài nháp' }
      if (body.type === 'CHAPTER') { created.lessonId = null; created.lessonTitle = null; created.chapterTitle = body.chapterId === QUIZ_IDS.otherChapter ? 'Chương chưa có bài' : 'Chương nháp' }
      state.quizzes.push(created); return answer(created)
    }
    const match = path.match(/^\/api\/v1\/teacher\/quizzes\/([^/]+)(?:\/(.+))?$/)
    if (match) {
      const q = state.quizzes.find(item => item.id === match[1]), action = match[2]
      if (!q) return answer(null, 404, 'Not found')
      if (state.deniedQuiz === q.id || (!writer && q.courseId !== QUIZ_IDS.course)) return answer(null, 403, 'Không được phân công khóa này.')
      const editorOf = (quiz: TeacherQuizRecord): TeacherQuizEditor => ({ quiz, sections: state.sections, groups: state.groups, questions: state.questions, pages: [] })
      if (!action && method === 'GET') return answer(editorOf(q))
      if (!action && method === 'PUT') { Object.assign(q, body); return answer(q) }
      if (!action && method === 'DELETE') { state.quizzes = state.quizzes.filter(item => item.id !== q.id); return answer(null) }
      if (action === 'publish' || action === 'unpublish') { q.status = action === 'publish' ? 'PUBLISHED' : q.attemptCount ? 'ARCHIVED' : 'DRAFT'; return answer(q) }
      if (action === 'duplicate') { const copy = { ...q, id: '50000000-0000-0000-0000-000000000005', title: `${q.title} bản sao`, status: 'DRAFT' as const, locked: false, attemptCount: 0 }; state.quizzes.push(copy); return answer(copy) }
      if (action === 'questions' && method === 'POST') {
        const added = (body.questions as TeacherQuizQuestion[]).map((v, index) => ({ ...question(), ...v,
          id: `60000000-0000-0000-0000-${String(state.nextQuestion++).padStart(12, '0')}`,
          sequence: state.questions.length + index + 1,
          options: v.options.map((o, i) => ({ ...o, id: `option-${i}`, label: String.fromCharCode(65 + i), sequence: i + 1 })),
        }))
        state.questions.push(...added)
        q.questionCount = state.questions.length
        return answer(added)
      }
      // A layout keeps the parts it names by id (an id of no part of the quiz is refused) and covers runs of questions by
      // their numbers, the narrowest part first; a part keeps only the subject and minutes the layout gives it.
      const layoutProblem = (specs: TeacherQuizSectionSpec[]) => {
        const known = new Set(state.sections.flatMap(section => [section.id, ...section.children.map(child => child.id)]))
        const named = specs.flatMap(spec => [spec, ...(spec.children ?? [])]).flatMap(spec => spec.id ? [spec.id] : [])
        if (named.some(id => !known.has(id))) return answer(null, 404, 'Quiz section not found')
        if (new Set(named).size !== named.length) return answer(null, 400, 'Quiz layout invalid')
        return null
      }
      const placeSections = (specs: TeacherQuizSectionSpec[]) => {
        const part = (spec: TeacherQuizSectionSpec, sequence: number, parentId: string | null): TeacherQuizSection => ({
          id: spec.id ?? `section-${state.nextSection++}`, title: spec.title.trim(), sequence, parentId,
          categoryId: spec.categoryId ?? null, categoryName: spec.categoryId === 'category-1' ? 'Toán' : null, suggestedMinutes: spec.suggestedMinutes ?? null,
          children: [], firstQuestion: spec.fromQuestion ?? 0, lastQuestion: spec.toQuestion ?? 0,
          questionCount: spec.fromQuestion && spec.toQuestion ? spec.toQuestion - spec.fromQuestion + 1 : 0,
        })
        state.sections = specs.map((spec, index) => {
          const top = part(spec, index + 1, null)
          top.children = (spec.children ?? []).map((child, childIndex) => part(child, childIndex + 1, top.id))
          return top
        })
        const narrowestFirst = [...state.sections.flatMap(section => section.children), ...state.sections]
        state.questions = state.questions.map(question => ({ ...question, sectionId: narrowestFirst.find(section =>
          section.firstQuestion > 0 && question.sequence >= section.firstQuestion && question.sequence <= section.lastQuestion)?.id ?? null }))
        state.groups = state.groups.map(group => ({ ...group, sectionId: state.questions.find(question => question.id === group.questionIds[0])?.sectionId ?? null }))
      }
      if (action === 'sections' && method === 'PUT') {
        const specs = body.sections as TeacherQuizSectionSpec[]
        const refused = layoutProblem(specs)
        if (refused) return refused
        placeSections(specs)
        return answer(state.sections)
      }
      // A draft is written as one free sheet, read once and then saved whole with its questions, passages and parts in one
      // transaction, as the server's sheet save: nothing changes when any of it is refused.
      if (action === 'sheet' && method === 'GET') {
        const sheet = state.sheets[q.id]
        return answer({ content: sheet?.content ?? null, version: sheet?.version ?? 0, ids: {}, editor: null })
      }
      if (action === 'sheet' && method === 'PUT') {
        const save = body as unknown as QuizSheetSave
        if (q.locked || q.attemptCount > 0) return answer(null, 409, 'Quiz đã có lượt làm.')
        if (q.status !== 'DRAFT') return answer(null, 409, 'Chỉ sửa được câu hỏi của bài kiểm tra đang là bản nháp.')
        const version = state.sheets[q.id]?.version ?? 0
        if (save.version !== version) return answer(null, 409, 'Đề vừa được lưu ở nơi khác. Tải lại để xem bản mới nhất.')
        const ids: Record<string, string> = {}
        // Passages by the id or key the sheet gives them: a known one takes the sheet's words, one with a key is new.
        const groups = new Map(state.groups.map(group => [group.id, { ...group }]))
        const byRef = new Map<string, TeacherQuizEditor['groups'][number]>()
        for (const spec of save.groups ?? []) {
          let group = spec.id ? groups.get(spec.id) : undefined
          if (spec.id && !group) return answer(null, 404, 'Question group not found')
          if (!spec.id) {
            if (!spec.key) return answer(null, 400, 'A new passage of the sheet needs a key.')
            group = { id: `group-${state.nextGroup++}`, sectionId: null, instruction: null, passage: null, imageUrl: null, sourcePage: null,
              sequence: 0, firstQuestion: 0, lastQuestion: 0, questionIds: [] }
            groups.set(group.id, group)
            if (ids[spec.key]) return answer(null, 400, `Two passages of the sheet share the name ${spec.key}.`)
            ids[spec.key] = group.id
          }
          group!.instruction = spec.instruction?.trim() || null
          group!.passage = spec.passage?.trim() || null
          const ref = spec.id ?? spec.key!
          if (byRef.has(ref)) return answer(null, 400, `Two passages of the sheet share the name ${ref}.`)
          byRef.set(ref, group!)
        }
        // A question's words replace what it said; what a request leaves out it keeps, and options sent replace its options.
        const apply = (before: TeacherQuizQuestion, request: SaveTeacherQuestionRequest, creating: boolean): TeacherQuizQuestion => {
          const next = { ...before, questionText: request.questionText.trim() }
          if (request.questionType) next.questionType = request.questionType
          if (creating || request.explanation != null) next.explanation = request.explanation?.trim() || null
          if (creating || request.imageUrl != null) next.imageUrl = request.imageUrl?.trim() || null
          if (creating || request.categoryId != null) {
            next.categoryId = request.categoryId ?? null
            next.categoryName = request.categoryId === 'category-1' ? 'Toán' : null
          }
          if (request.options) {
            next.options = request.options.map((option, index) => ({ id: `option-${index}`, label: String.fromCharCode(65 + index),
              sequence: index + 1, text: option.text.trim(), correct: option.correct }))
            if (next.questionType === 'SINGLE_CHOICE' && request.options.filter(option => option.correct).length > 1) next.questionType = 'MULTIPLE_CHOICE'
            next.correctLabels = next.options.filter(option => option.correct).map(option => option.label).join('')
          }
          return next
        }
        const current = new Map(state.questions.map(item => [item.id, item]))
        const paper: TeacherQuizQuestion[] = []
        for (const item of save.questions) {
          let next: TeacherQuizQuestion
          if (item.id) {
            const before = current.get(item.id)
            if (!before) return answer(null, 404, 'A question of the sheet is not in this quiz, or is listed twice.')
            current.delete(item.id)
            next = item.question ? apply(before, item.question, false) : { ...before }
          } else {
            if (!item.key || !item.question) return answer(null, 400, 'A new question of the sheet needs a key and its words.')
            if (ids[item.key]) return answer(null, 400, `Two items of the sheet share the key ${item.key}.`)
            const blank: TeacherQuizQuestion = { ...question(), id: `60000000-0000-0000-0000-${String(state.nextQuestion++).padStart(12, '0')}`,
              explanation: null, needsReview: false, reviewNote: null, options: [], correctLabels: '' }
            next = apply(blank, item.question, true)
            ids[item.key] = next.id
          }
          const group = item.group ? byRef.get(item.group) : undefined
          if (item.group && !group) return answer(null, 404, 'Question group not found')
          next.groupId = group?.id ?? null
          paper.push(next)
        }
        const refused = layoutProblem(save.sections ?? [])
        if (refused) return refused
        // What the sheet no longer holds goes; a passage sits where its first question is, one left without questions goes.
        paper.forEach((item, index) => { item.sequence = index + 1 })
        state.questions = paper
        state.groups = [...groups.values()].flatMap(group => {
          const members = paper.filter(item => item.groupId === group.id)
          return members.length ? [{ ...group, sequence: members[0].sequence, firstQuestion: members[0].sequence,
            lastQuestion: members.at(-1)!.sequence, questionIds: members.map(member => member.id) }] : []
        }).sort((a, b) => a.sequence - b.sequence)
        placeSections(save.sections ?? [])
        q.questionCount = state.questions.length
        // The stored sheet names new questions and passages by the ids they got.
        const renamed = (node: unknown): unknown => {
          if (Array.isArray(node)) return node.map(renamed)
          if (!node || typeof node !== 'object') return node
          const copy: Record<string, unknown> = {}
          for (const [key, value] of Object.entries(node)) copy[key] = renamed(value)
          const attrs = copy.attrs as Record<string, unknown> | undefined
          if (attrs) for (const tag of ['examItem', 'examGroup']) {
            const value = attrs[tag]
            if (typeof value === 'string' && ids[value]) attrs[tag] = ids[value]
          }
          return copy
        }
        const content = renamed(save.content) as Record<string, unknown>
        state.sheets[q.id] = { content, version: version + 1 }
        return answer({ content, version: version + 1, ids, editor: editorOf(q) })
      }
      if (action === 'questions/order' && method === 'PUT') {
        if (state.denyNextOrder) { state.denyNextOrder = false; return answer(null, 403, 'Không có quyền sắp xếp câu hỏi.') }
        if (q.locked || q.attemptCount > 0) return answer(null, 409, 'Quiz đã có lượt làm.')
        const ids = body.questionIds as string[]
        if (ids.length !== state.questions.length || new Set(ids).size !== ids.length || ids.some(id => !state.questions.some(question => question.id === id))) return answer(null, 400, 'Phải gửi đầy đủ câu hỏi một lần.')
        state.questions = ids.map((id, index) => ({ ...state.questions.find(question => question.id === id)!, sequence: index + 1 }))
        return answer(state.questions)
      }
      if (action === 'questions/reviewed') { q.needsReviewCount = 0; state.questions.forEach(item => { item.needsReview = false }); return answer({ reviewed: 1 }) }
      if (action === 'stats') return answer({ quizId: q.id, gradedAttempts: 1, inProgressAttempts: 0, practiceAttempts: 0, averagePercentage: 100, passRate: 100 })
      if (action === 'attempts') return answer([{ attemptId: QUIZ_IDS.attempt, studentName: 'Student QA', studentEmail: 'student@example.invalid', mode: 'EXAM', status: 'GRADED', attemptNumber: 1, startedAt: stamp, submittedAt: stamp, autoSubmitted: false, percentage: 100, correctCount: 1, totalQuestions: 1, passed: true, timeSpentSeconds: 60 }])
    }
    const questionMatch = path.match(/^\/api\/v1\/teacher\/questions\/([^/]+)$/)
    if (questionMatch && method === 'PUT') {
      const index = state.questions.findIndex(question => question.id === questionMatch[1])
      if (index < 0) return answer(null, 404, 'Question not found')
      state.questions[index] = { ...state.questions[index], ...body } as TeacherQuizQuestion
      if (body.options) state.questions[index].options = (body.options as TeacherQuizQuestion['options']).map((option, index) => ({
        ...option, id: `option-${index}`, label: String.fromCharCode(65 + index), sequence: index + 1,
      }))
      return answer(state.questions[index])
    }
    if (path === `/api/v1/teacher/attempts/${QUIZ_IDS.attempt}`) return answer({ attemptId: QUIZ_IDS.attempt,
      quizId: QUIZ_IDS.quiz, quizTitle: 'Quiz được giao', totalQuestions: 1, correctCount: 1, overallPercentage: 100, questions: [] })
    if (match?.[2] === 'labels' && method === 'GET') {
      return answer({ labels: [], patterns: [], status: null, progress: null })
    }
    // The assistant rests beside a draft's sheet and lists its conversations: none here.
    if (path === '/api/v1/ai-assistant/conversations' && method === 'GET') {
      return answer({ content: [], pageNumber: 0, pageSize: 20, totalElements: 0, totalPages: 0, last: true })
    }
    state.unmatched.push(`${method} ${path}`)
    return answer(null, 501, 'Fixture has no handler')
  })
  if (authenticated) await signIn(page, () => state.sessionToken)
  return state
}

/** Waits until a quiz editor has loaded its quiz: its top bar then offers the settings. */
export async function waitForEditor(page: Page) {
  await expect(page.getByRole('menubar').getByRole('menuitem', { name: 'Tệp', exact: true })).toBeVisible()
}

/**
 * An item of the editor's menus (Tệp, Xem, Công cụ), with its menu opened: saving, publishing, the settings and the
 * tools are there, as in the AI exam workspace. Close the menu with `closeEditorMenu` when the item is only read.
 */
export async function editorMenuItem(page: Page, menu: 'Tệp' | 'Chỉnh sửa' | 'Xem' | 'Chèn' | 'Định dạng' | 'Công cụ', name: string | RegExp) {
  const trigger = page.getByRole('menubar').getByRole('menuitem', { name: menu, exact: true })
  if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click()
  return page.getByRole('menu').getByRole('menuitem', { name, exact: true })
}

export async function closeEditorMenu(page: Page) {
  await page.keyboard.press('Escape')
}

/** The A4 sheet a draft is written on freely. */
export function quizSheet(page: Page) {
  return page.getByRole('textbox', { name: /^Trang giấy (đề thi|bài kiểm tra)$/ })
}

/** The question lines of the sheet: "Câu n." and what follows it on that line. */
export function sheetQuestionLines(page: Page) {
  return quizSheet(page).locator(':scope > p[data-exam-item]').filter({ hasText: /^Câu \d+\./ })
}

/**
 * Writes a question on the sheet as an author does: the empty "Câu n." a sheet offers, or a new one from Chèn → Câu hỏi;
 * its words after the number, its four options, and the right one marked by clicking its letter.
 */
export async function writeSheetQuestion(page: Page, stem: string, options: [string, string, string, string], right: number) {
  const empty = sheetQuestionLines(page).filter({ hasText: /^Câu \d+\.\s*$/ })
  if (await empty.count() === 0) await (await editorMenuItem(page, 'Chèn', 'Câu hỏi')).click()
  const line = empty.last()
  await line.click()
  await page.keyboard.press('End')
  await page.keyboard.type(stem)
  const grid = sheetQuestionLines(page).filter({ hasText: stem }).locator('xpath=following-sibling::*[1]')
  for (const [index, text] of options.entries()) {
    await grid.locator('.exam-choice-body').nth(index).click()
    await page.keyboard.type(text)
  }
  await grid.locator('.exam-choice-label').nth(right).click()
  await expect(grid.locator('[data-exam-correct="true"]')).toHaveCount(1)
}

/** Types a question's words over on the sheet: the caret after its last word, the old words taken back, the new typed. */
export async function retypeSheetStem(page: Page, number: number, before: string, after: string) {
  const line = sheetQuestionLines(page).filter({ hasText: new RegExp(`^Câu ${number}\\.`) })
  await expect(line).toHaveText(`Câu ${number}. ${before}`)
  await line.click()
  await page.keyboard.press('End')
  for (let typed = 0; typed < before.length; typed++) await page.keyboard.press('Backspace')
  await page.keyboard.type(after)
  await expect(line).toHaveText(`Câu ${number}. ${after}`)
}

/** The writes a test made, the sheet's saves among them. */
export function sheetSaves(state: { requests: Array<{ method: string; path: string; body: Record<string, unknown> }> }, quizId: string) {
  return state.requests.filter(request => request.method === 'PUT' && request.path === `/api/v1/teacher/quizzes/${quizId}/sheet`)
}

export async function saveEditor(page: Page) {
  await (await editorMenuItem(page, 'Tệp', 'Lưu thay đổi')).click()
}

export async function publishEditor(page: Page) {
  await (await editorMenuItem(page, 'Tệp', 'Lưu và xuất bản')).click()
  // A placement test shows how many questions each area has before it goes out.
  await page.getByRole('dialog', { name: 'Xuất bản đề đánh giá đầu vào?' }).getByRole('button', { name: 'Xuất bản', exact: true }).click()
}

/** Every quiz editor keeps its settings in a dialog, opened from the Công cụ menu; open it before touching a setting. */
export async function openEditorSettings(page: Page) {
  await (await editorMenuItem(page, 'Công cụ', 'Thiết lập…')).click()
}

/**
 * The settings panel: a column beside the questions in the whole-window editor on a wide screen, a sheet over the editor
 * inside the console or on a narrow one.
 */
export function editorSettings(page: Page) {
  return page.getByRole('dialog').or(page.getByRole('complementary', { name: /^Thiết lập/ }))
}

/** Closes the settings panel so the editor behind it can be used again. */
export async function closeEditorSettings(page: Page) {
  await editorSettings(page).getByRole('button', { name: 'Xong', exact: true }).click()
}
