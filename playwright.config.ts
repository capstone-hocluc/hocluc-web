import { defineConfig, devices } from '@playwright/test'

// These tests never call the live API: the browser routes every API request to a fixture.
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: ['learning-goals.spec.ts', 'confidence-settings.spec.ts', 'credit-settings.spec.ts', 'zoom-settings.spec.ts', 'email-settings.spec.ts', 'sepay-settings.spec.ts', 'ai-settings.spec.ts', 'personal-roadmap.spec.ts', 'core-crud.spec.ts', 'course-content-import.spec.ts', 'chat.spec.ts', 'landing.spec.ts', 'course-catalog.spec.ts', 'quiz-permissions.spec.ts', 'placement.spec.ts', 'free-exams.spec.ts', 'purchase.spec.ts', 'lesson-labels.spec.ts', 'lesson-markdown.spec.ts', 'notifications.spec.ts', 'quiz-import.spec.ts', 'auth-cookie.spec.ts', 'question-bank.spec.ts', 'question-bank-authoring.spec.ts', 'question-bank-review.spec.ts', 'master-data.spec.ts', 'master-data-structure.spec.ts', 'master-data-validation.spec.ts', 'master-data-version-flow.spec.ts', 'quiz-paper.spec.ts', 'console-nav.spec.ts', 'roadmap-phases.spec.ts', 'labels-trace.spec.ts', 'course-duration.spec.ts', 'category-tree.spec.ts', 'subject-scopes.spec.ts', 'bank-rounds.spec.ts', 'bank-paper-key.spec.ts', 'ai-assistant.spec.ts', 'exam-doc-charts.spec.ts', 'exam-doc-figures.spec.ts', 'credits.spec.ts', 'student-schedule.spec.ts', 'learning-profile-ui.spec.ts', 'live-class-booking.spec.ts', 'live-room-media.spec.ts', 'live-timetable.spec.ts', 'live-program.spec.ts', 'live-kpi.spec.ts', 'availability-registration.spec.ts', 'teacher-zoom.spec.ts', 'teacher-portrait.spec.ts', 'teacher-overview.spec.ts', 'teacher-classes.spec.ts', 'attempt-results.spec.ts', 'auth-design.spec.ts', 'course-reviews.spec.ts', 'select-menu.spec.ts', 'revenue.spec.ts', 'video-library-thumbs.spec.ts', 'live-class-settings.spec.ts', 'student-live-strip.spec.ts', 'question-area.spec.ts'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  outputDir: 'test-results',
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:5192',
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5192 --strictPort',
    url: 'http://127.0.0.1:5192',
    reuseExistingServer: false,
    env: { VITE_API_BASE_URL: 'http://127.0.0.1:1', VITE_DEV_API_PROXY: 'false' },
    timeout: 60_000,
  },
})
