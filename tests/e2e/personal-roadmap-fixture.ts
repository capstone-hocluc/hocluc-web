import type { Page } from '@playwright/test'
import type {
  MentorAssignedStudent,
  PersonalRoadmapResponse,
  StudentMasteryResponse,
} from '../../src/services/roadmapService'

export const PERSONAL_ROADMAP_IDS = {
  student: '40000000-0000-0000-0000-000000000010',
  courseMain: '10000000-0000-0000-0000-000000000001',
  courseSecond: '10000000-0000-0000-0000-000000000002',
  phase1: '20000000-0000-0000-0000-000000000011',
  phase2: '20000000-0000-0000-0000-000000000012',
  chapter1: '20000000-0000-0000-0000-000000000001',
  section1: '20000000-0000-0000-0000-000000000021',
  lessonWeak: '30000000-0000-0000-0000-000000000011',
  lessonCompleted: '30000000-0000-0000-0000-000000000012',
  lessonPending: '30000000-0000-0000-0000-000000000013',
  lessonSkipped: '30000000-0000-0000-0000-000000000014',
  quizWeak: '50000000-0000-0000-0000-000000000011',
  quizReview: '50000000-0000-0000-0000-000000000012',
  categoryMath: '60000000-0000-0000-0000-000000000011',
  categoryProb: '60000000-0000-0000-0000-000000000012',
}

const STAMP = '2026-11-30T08:00:00Z'

export function buildStudentMastery(
  overrides: Partial<StudentMasteryResponse> = {}
): StudentMasteryResponse {
  return {
    studentId: PERSONAL_ROADMAP_IDS.student,
    computedAt: STAMP,
    totalAssessedSkills: 4,
    masteredCount: 1,
    developingCount: 1,
    weakCount: 2,
    insufficientCount: 0,
    dueReviewCount: 1,
    subjects: [
      {
        categoryId: PERSONAL_ROADMAP_IDS.categoryMath,
        categoryName: 'Toán học',
        categorySlug: 'toan-hoc',
        totalSkills: 4,
        assessedSkills: 4,
        masteredCount: 1,
        developingCount: 1,
        weakCount: 2,
        insufficientCount: 0,
        dueReviewCount: 1,
        averageMastery: 0.52,
      },
      {
        categoryId: PERSONAL_ROADMAP_IDS.categoryProb,
        categoryName: 'Xác suất',
        categorySlug: 'xac-suat',
        totalSkills: 2,
        assessedSkills: 1,
        masteredCount: 0,
        developingCount: 1,
        weakCount: 0,
        insufficientCount: 0,
        dueReviewCount: 0,
        averageMastery: 0.65,
      },
    ],
    weakSkills: [
      {
        skillCode: 'TOAN-HAMSO-01',
        skillNameVi: 'Hàm số bậc hai',
        categoryId: PERSONAL_ROADMAP_IDS.categoryMath,
        categoryName: 'Toán học',
        source: 'EVIDENCE',
        rawScore: 0.35,
        cappedMastery: 0.35,
        totalAttempts: 10,
        correctAttempts: 3,
        lastAnsweredAt: STAMP,
        rootCause: true,
        blocksSkillCodes: ['TOAN-HAMSO-02'],
        weakPrerequisiteCodes: ['TOAN-DAISO-00'],
        unassessedPrerequisiteCodes: [],
        reason: 'Sai 7/10 câu khảo sát parabol và cực trị.',
      },
      {
        skillCode: 'TOAN-HAMSO-02',
        skillNameVi: 'Bất phương trình bậc hai',
        categoryId: PERSONAL_ROADMAP_IDS.categoryMath,
        categoryName: 'Toán học',
        source: 'EVIDENCE',
        rawScore: 0.4,
        cappedMastery: 0.4,
        totalAttempts: 5,
        correctAttempts: 2,
        lastAnsweredAt: STAMP,
        rootCause: false,
        blocksSkillCodes: [],
        weakPrerequisiteCodes: ['TOAN-HAMSO-01'],
        unassessedPrerequisiteCodes: [],
        reason: 'Cần củng cố dấu tam thức bậc hai.',
      },
    ],
    skills: [
      {
        skillCode: 'TOAN-HAMSO-01',
        skillNameVi: 'Hàm số bậc hai',
        categoryId: PERSONAL_ROADMAP_IDS.categoryMath,
        categoryName: 'Toán học',
        prerequisiteSkillCode: 'TOAN-DAISO-00',
        status: 'WEAK',
        rawScore: 0.35,
        cappedMastery: 0.35,
        totalAttempts: 10,
        correctAttempts: 3,
        recentSampleSize: 5,
        lastAnsweredAt: STAMP,
        forgettingRisk: 0.25,
        daysSinceLast: 2,
        latestWrong: true,
        lapseCount: 2,
        dueForReview: false,
        reviewReason: null,
      },
      {
        skillCode: 'TOAN-DAISO-00',
        skillNameVi: 'Biến đổi đại số cơ bản',
        categoryId: PERSONAL_ROADMAP_IDS.categoryMath,
        categoryName: 'Toán học',
        prerequisiteSkillCode: null,
        status: 'DEVELOPING',
        rawScore: 0.65,
        cappedMastery: 0.65,
        totalAttempts: 8,
        correctAttempts: 5,
        recentSampleSize: 5,
        lastAnsweredAt: STAMP,
        forgettingRisk: 0.72,
        daysSinceLast: 12,
        latestWrong: false,
        lapseCount: 1,
        dueForReview: true,
        reviewReason: 'Đã 12 ngày chưa ôn tập lại.',
      },
      {
        skillCode: 'XACSUAT-01',
        skillNameVi: 'Hoán vị và tổ hợp',
        categoryId: PERSONAL_ROADMAP_IDS.categoryProb,
        categoryName: 'Xác suất',
        prerequisiteSkillCode: null,
        status: 'MASTERED',
        rawScore: 0.92,
        cappedMastery: 0.92,
        totalAttempts: 12,
        correctAttempts: 11,
        recentSampleSize: 5,
        lastAnsweredAt: STAMP,
        forgettingRisk: 0.1,
        daysSinceLast: 1,
        latestWrong: false,
        lapseCount: 0,
        dueForReview: false,
        reviewReason: null,
      },
    ],
    ...overrides,
  }
}

export function buildPersonalRoadmap(
  overrides: Partial<PersonalRoadmapResponse> = {}
): PersonalRoadmapResponse {
  const mastery = buildStudentMastery()
  const priorityLesson = {
    lessonId: PERSONAL_ROADMAP_IDS.lessonWeak,
    title: 'Bài 1: Khảo sát hàm số bậc hai',
    chapterId: PERSONAL_ROADMAP_IDS.chapter1,
    chapterTitle: 'Chương 1: Hàm số',
    courseId: PERSONAL_ROADMAP_IDS.courseMain,
    courseTitle: 'ĐGNL Toàn diện 2027',
    contentSectionId: PERSONAL_ROADMAP_IDS.section1,
    contentSectionTitle: 'Phần Toán học',
    fromGift: false,
    state: 'PRIORITY_WEAK' as const,
    unlabelled: false,
    priorityBucket: 1,
    skillCodes: ['TOAN-HAMSO-01'],
    skillNames: ['Hàm số bậc hai'],
    weakSkillCodes: ['TOAN-HAMSO-01'],
    quizId: PERSONAL_ROADMAP_IDS.quizWeak,
    quizTitle: 'Luyện tập hàm số bậc hai',
    reason: 'Ưu tiên học trước vì gắn với kỹ năng yếu gốc.',
  }
  return {
    studentId: PERSONAL_ROADMAP_IDS.student,
    computedAt: STAMP,
    hasEnrolledCourse: true,
    selectedCourseId: PERSONAL_ROADMAP_IDS.courseMain,
    selectedCourseTitle: 'ĐGNL Toàn diện 2027',
    selectedCourseType: 'MAIN',
    enrolledCourses: [
      {
        courseId: PERSONAL_ROADMAP_IDS.courseMain,
        title: 'ĐGNL Toàn diện 2027',
        courseType: 'MAIN',
        selected: true,
      },
      {
        courseId: PERSONAL_ROADMAP_IDS.courseSecond,
        title: 'ĐGNL Tăng tốc 2027',
        courseType: 'MAIN',
        selected: false,
      },
    ],
    coverage: {
      labelledLessons: 3,
      totalLessons: 4,
      coverageRatio: 0.75,
    },
    nextAction: {
      type: 'STUDY_LESSON',
      reason: 'Kỹ năng Hàm số bậc hai đang dưới ngưỡng đạt.',
      courseId: PERSONAL_ROADMAP_IDS.courseMain,
      lessonId: priorityLesson.lessonId,
      lessonTitle: priorityLesson.title,
      quizId: priorityLesson.quizId,
      quizTitle: priorityLesson.quizTitle,
      skillCode: 'TOAN-HAMSO-01',
      skillNameVi: 'Hàm số bậc hai',
    },
    nextLesson: priorityLesson,
    phases: [
      {
        phaseId: PERSONAL_ROADMAP_IDS.phase1,
        name: 'Giai đoạn 1: Nền tảng',
        description: null,
        sequence: 1,
        totalLessons: 3,
        completedLessons: 1,
        skippedMasteredLessons: 1,
        remainingLessons: 1,
        lessons: [
          priorityLesson,
          {
            ...priorityLesson,
            lessonId: PERSONAL_ROADMAP_IDS.lessonCompleted,
            title: 'Bài 2: Tập xác định và tính đơn điệu',
            state: 'COMPLETED',
            weakSkillCodes: [],
            quizId: null,
            quizTitle: null,
            reason: null,
          },
          {
            ...priorityLesson,
            lessonId: PERSONAL_ROADMAP_IDS.lessonSkipped,
            title: 'Bài 3: Hoán vị và tổ hợp',
            state: 'SKIPPED_MASTERED',
            skillCodes: ['XACSUAT-01'],
            skillNames: ['Hoán vị và tổ hợp'],
            weakSkillCodes: [],
            quizId: null,
            quizTitle: null,
            reason: 'Bạn đã vững toàn bộ kỹ năng trong bài này.',
          },
        ],
      },
      {
        phaseId: PERSONAL_ROADMAP_IDS.phase2,
        name: 'Giai đoạn 2: Luyện đề',
        description: null,
        sequence: 2,
        totalLessons: 1,
        completedLessons: 0,
        skippedMasteredLessons: 0,
        remainingLessons: 1,
        lessons: [
          {
            ...priorityLesson,
            lessonId: PERSONAL_ROADMAP_IDS.lessonPending,
            title: 'Bài 4: Đề tổng hợp chương',
            chapterTitle: 'Chương 2: Luyện đề',
            state: 'PENDING',
            unlabelled: true,
            skillCodes: [],
            skillNames: [],
            weakSkillCodes: [],
            quizId: null,
            quizTitle: null,
            reason: null,
          },
        ],
      },
    ],
    weakSkills: mastery.weakSkills,
    reviewQueue: [
      {
        skillCode: 'TOAN-DAISO-00',
        skillNameVi: 'Biến đổi đại số cơ bản',
        categoryId: PERSONAL_ROADMAP_IDS.categoryMath,
        categoryName: 'Toán học',
        forgettingRisk: 0.72,
        daysSinceLast: 12,
        latestWrong: false,
        lapseCount: 1,
        due: true,
        reason: 'Đã 12 ngày chưa ôn tập lại.',
        courseId: PERSONAL_ROADMAP_IDS.courseMain,
        courseTitle: 'ĐGNL Toàn diện 2027',
        lessonId: PERSONAL_ROADMAP_IDS.lessonCompleted,
        lessonTitle: 'Bài 2: Tập xác định và tính đơn điệu',
        quizId: PERSONAL_ROADMAP_IDS.quizReview,
        quizTitle: 'Ôn tập đại số cơ bản',
      },
    ],
    ...overrides,
  }
}

export function buildEmptyPersonalRoadmap(
  overrides: Partial<PersonalRoadmapResponse> = {}
): PersonalRoadmapResponse {
  return {
    studentId: PERSONAL_ROADMAP_IDS.student,
    computedAt: STAMP,
    hasEnrolledCourse: false,
    selectedCourseId: null,
    selectedCourseTitle: null,
    selectedCourseType: null,
    enrolledCourses: [],
    coverage: { labelledLessons: 0, totalLessons: 0, coverageRatio: 0 },
    nextAction: {
      type: 'TAKE_PLACEMENT',
      reason: 'Làm đề đánh giá đầu vào để hệ thống xác định kỹ năng cần ưu tiên.',
      courseId: null,
      lessonId: null,
      lessonTitle: null,
      quizId: null,
      quizTitle: null,
      skillCode: null,
      skillNameVi: null,
    },
    nextLesson: null,
    phases: [],
    weakSkills: [],
    reviewQueue: [],
    ...overrides,
  }
}

export function buildMentorAssignedStudents(): MentorAssignedStudent[] {
  return [
    {
      studentId: PERSONAL_ROADMAP_IDS.student,
      displayName: 'Nguyễn Minh An',
      email: 'minhan@example.invalid',
      weakSkillCount: 2,
      topWeakSkillName: 'Hàm số bậc hai',
      dueReviewCount: 1,
      lastConversationAt: STAMP,
    },
    {
      studentId: '40000000-0000-0000-0000-000000000020',
      displayName: 'Trần Thu Hà',
      email: 'thuha@example.invalid',
      weakSkillCount: 0,
      topWeakSkillName: null,
      dueReviewCount: 0,
      lastConversationAt: null,
    },
  ]
}

/**
 * Registers route handlers for the 5 `/api/v1/learning/**` endpoints added by PR #80.
 * Intended to be called AFTER base fixtures (`installQuizFixture`, `installCrudFixture`, or
 * `installChatFixture`) so Playwright evaluates these routes first while leaving auth/shell
 * routes untouched.
 */
export async function installPersonalRoadmapRoutes(page: Page) {
  const state = {
    roadmap: buildPersonalRoadmap(),
    mastery: buildStudentMastery(),
    mentorStudents: buildMentorAssignedStudents(),
    roadmapStatus: 200,
    masteryStatus: 200,
    mentorStudentsStatus: 200,
    roadmapGate: null as Promise<void> | null,
    goalGap: {
      targetExam: 'DGNL_HCM', targetExamYear: 2027, targetUniversityName: null, targetMajorName: null,
      targetScore: null as number | null, targetScoreSource: 'NONE', scaleMax: 1200, estimatedScore: null,
      estimateSource: 'NONE', estimatedAt: null, level: null, gap: null, examDate: null, daysLeft: null,
    },
    requests: [] as Array<{ method: string; path: string; courseId: string | null }>,
  }

  const ok = (data: unknown) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, status: 200, message: 'OK', data }),
  })
  const err = (status: number, message: string) => ({
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: false, status, message }),
  })

  await page.route('**/api/v1/learning/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const courseId = url.searchParams.get('courseId')
    state.requests.push({ method: request.method(), path, courseId })

    if (path === '/api/v1/learning/roadmap/me' || path.startsWith('/api/v1/learning/roadmap/students/')) {
      const gate = state.roadmapGate
      if (gate) await gate
      if (state.roadmapStatus >= 400) {
        return route.fulfill(err(state.roadmapStatus, 'Không thể tải lộ trình học.'))
      }
      const payload: PersonalRoadmapResponse = courseId
        ? {
            ...state.roadmap,
            selectedCourseId: courseId,
            selectedCourseTitle:
              state.roadmap.enrolledCourses.find((c) => c.courseId === courseId)?.title ??
              state.roadmap.selectedCourseTitle,
            enrolledCourses: state.roadmap.enrolledCourses.map((c) => ({
              ...c,
              selected: c.courseId === courseId,
            })),
          }
        : state.roadmap
      return route.fulfill(ok(payload))
    }

    if (path === '/api/v1/learning/goal-gap/me') return route.fulfill(ok(state.goalGap))

    if (path === '/api/v1/learning/mastery/me' || path.startsWith('/api/v1/learning/mastery/students/')) {
      if (state.masteryStatus >= 400) {
        return route.fulfill(err(state.masteryStatus, 'Không thể tải mức độ nắm vững kỹ năng.'))
      }
      return route.fulfill(ok(state.mastery))
    }

    if (path === '/api/v1/learning/mentor/students') {
      if (state.mentorStudentsStatus >= 400) {
        return route.fulfill(err(state.mentorStudentsStatus, 'Không thể tải danh sách học viên.'))
      }
      return route.fulfill(ok(state.mentorStudents))
    }

    return route.fallback()
  })

  return state
}
