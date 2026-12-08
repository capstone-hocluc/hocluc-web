// Staff area URLs. Every admin / manager / staff / teacher page lives under
// /console so one prefix separates it from the learner site (landing, /login,
// /student/*). Old un-prefixed URLs are rewritten to the new form on load.
//
//   /console/login
//   /console/{admin|manager|staff|teacher|mentor}/<page>

export const CONSOLE_LOGIN_PATH = '/console/login'
export const TEACHER_SCHEDULE_PATH = '/console/teacher/schedule'
export const TEACHER_ZOOM_CARD_PATH = `${TEACHER_SCHEDULE_PATH}#teacher-zoom-card`

export function teacherLiveRoomPath(liveClassId: string) {
  return `/console/teacher/live-classes/${encodeURIComponent(liveClassId)}/room`
}

export function teacherLiveRoomId(path: string) {
  const match = stripConsolePrefix(path.split(/[?#]/, 1)[0]).match(/^\/teacher\/live-classes\/([^/]+)\/room$/)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

/** Convert the console's quiz page keys into reloadable URLs. */
export function quizPagePath(page: string): string {
  const editor = page.match(/^(quizzes|mock-exams|placements)-(edit|view)-([0-9a-f-]+)$/i)
  if (editor) return `${editor[1]}/${editor[3]}${editor[2] === 'edit' ? '/edit' : ''}`
  return page.replace(/^(quizzes|mock-exams|placements)-new$/, '$1/new')
}

/** The tab a quiz page belongs to. Placement tests share the exams tab; their old addresses still open. */
export function quizMenuPage(page: string): string {
  if (/^quizzes(?:-|$)/.test(page)) return 'quizzes'
  if (/^(?:mock-exams|placements)(?:-|$)/.test(page)) return 'mock-exams'
  return page
}

export function isQuizPage(page: string): boolean {
  return ['quizzes', 'mock-exams', 'attempts'].includes(quizMenuPage(page))
}

const LEGACY_AREA = /^\/(admin|manager|staff|teacher|mentor)(?=\/|$)/
const LEGACY_LOGIN = /^\/(admin|management)\/login\/?$/

export function isConsolePath(pathname: string) {
  return /^\/console(\/|$)/.test(pathname) || LEGACY_AREA.test(pathname) || /^\/management(\/|$)/.test(pathname)
}

/** True for the staff sign-in page, under its current or either legacy URL. */
export function isConsoleLoginPath(pathname: string) {
  const path = pathname.replace(/\/$/, '')
  return path === CONSOLE_LOGIN_PATH || path === '/console' || LEGACY_LOGIN.test(path)
}

/** Maps a legacy staff URL to its /console form; any other path is returned unchanged. */
export function toConsolePath(path: string) {
  const [pathname, ...rest] = path.split('?')
  const query = rest.length ? `?${rest.join('?')}` : ''
  if (LEGACY_LOGIN.test(pathname)) return `${CONSOLE_LOGIN_PATH}${query}`
  if (LEGACY_AREA.test(pathname)) return `/console${pathname}${query}`
  return path
}

/** Drops the /console prefix so existing area/page matching keeps working. */
export function stripConsolePrefix(pathname: string) {
  return pathname.replace(/^\/console(?=\/)/, '')
}
