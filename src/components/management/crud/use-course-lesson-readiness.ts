import { useEffect, useState } from 'react'
import type { ChapterAdmin } from '../../../services/chapterAdminService'
import { getAdminLessons } from '../../../services/lessonAdminService'

/** Chapter summaries have no lesson count. Stop reading as soon as a chapter has a lesson. */
export function useCourseLessonReadiness(chapters: ChapterAdmin[] | null): boolean | null {
  const [result, setResult] = useState<{ chapters: ChapterAdmin[]; hasLessons: boolean }>()

  useEffect(() => {
    if (!chapters?.length) return
    const controller = new AbortController()
    const { signal } = controller

    async function check() {
      let checkedAll = true
      for (const chapter of chapters) {
        try {
          const lessons = await getAdminLessons(chapter.id, signal)
          if (signal.aborted) return
          if (lessons.length > 0) {
            setResult({ chapters, hasLessons: true })
            return
          }
        } catch {
          if (signal.aborted) return
          checkedAll = false
        }
      }
      if (checkedAll) setResult({ chapters, hasLessons: false })
    }

    void check()
    return () => controller.abort()
  }, [chapters])

  if (chapters?.length === 0) return false
  return result?.chapters === chapters ? result.hasLessons : null
}
