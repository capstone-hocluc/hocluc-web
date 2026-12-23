// Single source of truth for Student Area URLs: builders (used everywhere a
// path used to be concatenated by hand), a parser (used by StudentRoutes to
// pick the page), and legacy-URL normalisation.
//
//   /student/learning-profile | profile
//   /student/courses[/:courseId/study[/lessons/:lessonId]]
//   /student/assessments/quizzes/:quizId[/attempts/:attemptId]
//   /student/assessments/attempts/:attemptId/review
//   /student/assessments/placement[/result | /attempts/:attemptId[/review]]

const enc = encodeURIComponent

export const studentRoutes = {
  schedule: () => '/student/schedule',
  liveRoom: (liveClassId: string) => `/student/live-classes/${enc(liveClassId)}/room`,
  liveReplay: (liveClassId: string) => `/student/live-classes/${enc(liveClassId)}/replay`,
  chat: (id?: string) => id ? `/student/chat/${enc(id)}` : '/student/chat',
  learningProfile: () => '/student/learning-profile',
  roadmap: () => '/student/roadmap',
  tutor: () => '/student/tutor',
  wallet: () => '/student/wallet',
  profile: (section?: 'personal' | 'student' | 'security' | 'wallet' | 'orders') =>
    section ? `/student/profile?section=${enc(section)}` : '/student/profile',
  courses: () => '/student/courses',
  courseStudy: (courseId: string, tab?: 'exams') =>
    `/student/courses/${enc(courseId)}/study${tab ? `?tab=${tab}` : ''}`,
  lesson: (courseId: string, lessonId: string) =>
    `/student/courses/${enc(courseId)}/study/lessons/${enc(lessonId)}`,
  /** A lesson opened on one video, from a given second: where a wrong answer sends the student back to. */
  lessonAt: (courseId: string, lessonId: string, videoId: string | null, second: number | null) => {
    const params = new URLSearchParams()
    if (videoId) params.set('video', videoId)
    if (videoId && second != null && second > 0) params.set('t', String(second))
    const query = params.toString()
    return `/student/courses/${enc(courseId)}/study/lessons/${enc(lessonId)}${query ? `?${query}` : ''}`
  },
  quiz: (quizId: string) => `/student/assessments/quizzes/${enc(quizId)}`,
  quizAttempt: (quizId: string, attemptId: string) =>
    `/student/assessments/quizzes/${enc(quizId)}/attempts/${enc(attemptId)}`,
  attemptReview: (attemptId: string) => `/student/assessments/attempts/${enc(attemptId)}/review`,
  assessments: (tab?: 'course' | 'free', courseId?: string) => {
    const query = new URLSearchParams()
    if (tab) query.set('tab', tab)
    if (courseId) query.set('course', courseId)
    return `/student/assessments${query.size ? `?${query}` : ''}`
  },
  placement: () => '/free-exams',
  placementResult: () => '/student/assessments/placement/result',
  placementAttempt: (attemptId: string) =>
    `/student/assessments/placement/attempts/${enc(attemptId)}`,
  placementReview: (attemptId: string) =>
    `/student/assessments/placement/attempts/${enc(attemptId)}/review`,
}

export type StudentRoute =
  | { name: 'schedule' }
  | { name: 'live-room'; liveClassId: string }
  | { name: 'live-replay'; liveClassId: string }
  | { name: 'chat'; conversationId?: string }
  | { name: 'learning-profile' }
  | { name: 'roadmap' }
  | { name: 'tutor' }
  | { name: 'wallet' }
  | { name: 'profile' }
  | { name: 'courses' }
  | { name: 'course-study'; courseId: string }
  | { name: 'lesson'; courseId: string; lessonId: string }
  | { name: 'quiz'; quizId: string }
  | { name: 'quiz-attempt'; quizId: string; attemptId: string }
  | { name: 'attempt-review'; attemptId: string }
  | { name: 'assessments' }
  | { name: 'placement' }
  | { name: 'placement-result' }
  | { name: 'placement-attempt'; attemptId: string }
  | { name: 'placement-review'; attemptId: string }

function segmentsOf(path: string) {
  return path.split('?')[0].split('/').filter(Boolean).map(decodeURIComponent)
}

// Old public URLs that now live inside the Student Area:
//   /courses/:id/study[/lessons/:lid]  ->  /student/courses/...
//   /assessments/...                   ->  /student/assessments/...
// /courses/:id (public course detail) is deliberately NOT mapped.
export function toStudentPath(path: string) {
  if (/^\/student\/dashboard\/?(?:[?#].*)?$/.test(path)) return '/student/learning-profile'
  const oldCoursePath = path.match(/^(\/student\/courses\/[^/?#]+)\/?([?#].*)?$/)
  if (oldCoursePath) return `${oldCoursePath[1]}/study${oldCoursePath[2] ?? ''}`

  const parts = path.split('/').filter(Boolean)
  const isLegacyStudy =
    parts[0] === 'courses' &&
    parts[2] === 'study' &&
    (parts.length === 3 || (parts.length === 5 && parts[3] === 'lessons'))
  if (isLegacyStudy || parts[0] === 'assessments') return `/student/${parts.join('/')}`
  return path
}

export function isStudentPath(path: string) {
  const [root] = segmentsOf(path)
  return root === 'student'
}

// Returns null for anything that isn't a known Student Area URL.
export function parseStudentRoute(path: string): StudentRoute | null {
  const [root, area, a, b, c, d] = segmentsOf(path)
  const rest = segmentsOf(path).slice(2)
  if (root !== 'student') return null

  switch (area) {
    case 'chat':
      if (rest.length === 0) return { name: 'chat' }
      return rest.length === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(a)
        ? { name: 'chat', conversationId: a } : null
    case 'schedule':
      return rest.length === 0 ? { name: 'schedule' } : null
    case 'live-classes':
      if (rest.length !== 2) return null
      return b === 'room' ? { name: 'live-room', liveClassId: a } : b === 'replay' ? { name: 'live-replay', liveClassId: a } : null
    case 'learning-profile':
      return rest.length === 0 ? { name: 'learning-profile' } : null
    case 'roadmap':
      return rest.length === 0 ? { name: 'roadmap' } : null
    case 'tutor':
      return rest.length === 0 ? { name: 'tutor' } : null
    case 'wallet':
      return rest.length === 0 ? { name: 'wallet' } : null
    case 'profile':
      return rest.length === 0 ? { name: 'profile' } : null
    case 'courses': {
      if (rest.length === 0) return { name: 'courses' }
      const courseId = a
      if (b === 'study') {
        if (rest.length === 2) return { name: 'course-study', courseId }
        if (rest.length === 4 && c === 'lessons') return { name: 'lesson', courseId, lessonId: d }
        return null
      }
      return null
    }
    case 'assessments': {
      if (rest.length === 0) return { name: 'assessments' }
      if (a === 'quizzes' && rest.length === 2) return { name: 'quiz', quizId: b }
      if (a === 'quizzes' && rest.length === 4 && c === 'attempts')
        return { name: 'quiz-attempt', quizId: b, attemptId: d }
      if (a === 'attempts' && rest.length === 3 && c === 'review')
        return { name: 'attempt-review', attemptId: b }
      if (a === 'placement') {
        if (rest.length === 1) return { name: 'placement' }
        if (rest.length === 2 && b === 'result') return { name: 'placement-result' }
        if (rest.length === 3 && b === 'attempts')
          return { name: 'placement-attempt', attemptId: c }
        if (rest.length === 4 && b === 'attempts' && d === 'review')
          return { name: 'placement-review', attemptId: c }
      }
      return null
    }
    default:
      return null
  }
}

export function isStudentAssessmentsPath(value: unknown): value is string {
  return typeof value === 'string' && !value.includes('\\') && /^\/student\/assessments(?:\?[^#]*)?$/.test(value)
}
