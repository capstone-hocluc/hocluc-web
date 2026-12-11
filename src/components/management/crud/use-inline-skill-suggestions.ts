import { useCallback, useEffect, useRef, useState } from 'react'
import {
  acceptSkillSuggestion,
  getSkillSuggestions,
  rejectSkillSuggestion,
  startSkillSuggestions,
} from '../../../services/lessonLabelService'
import type { LessonSkillSuggestion, SkillSuggestionRun } from '../../../types/lessonLabels'
import { crudError } from './crud-errors'

const POLL_MS = 3000
/** Kept at once: a lesson's most likely suggestion when at least this likely, and every other one past `KEEP_AT`. */
const KEEP_FIRST_AT = 0.3
const KEEP_AT = 0.5

const isRunning = (run: SkillSuggestionRun | null | undefined) =>
  run?.status === 'PENDING' || run?.status === 'RUNNING'

/** The suggestions a lesson starts with kept. */
function keptAtFirst(rows: LessonSkillSuggestion[]): string[] {
  return rows.filter((row, i) => row.confidence >= (i === 0 ? KEEP_FIRST_AT : KEEP_AT)).map((row) => row.id)
}

/**
 * Skill suggestions for a saved course, shown in its chapters and lessons: start a run, wait for it, then keep or drop
 * each suggestion and save them all at once - the kept ones become the lessons' skills, the dropped ones are rejected.
 */
export function useInlineSkillSuggestions(
  courseId: string,
  enabled: boolean,
  /** The chapters of suggestions just shown, to be opened so they can be read where the lessons are. */
  onShown: (chapterIds: string[]) => void
) {
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [byLesson, setByLesson] = useState<Map<string, LessonSkillSuggestion[]>>(() => new Map())
  const [kept, setKept] = useState<Set<string>>(() => new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const mounted = useRef(true)
  const shown = useRef(onShown)
  shown.current = onShown

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  /** Follows the course's run until it ends, then shows its pending suggestions. */
  const follow = useCallback(async () => {
    try {
      for (;;) {
        const result = await getSkillSuggestions(courseId, 'PENDING')
        if (!mounted.current) return
        if (isRunning(result.run)) {
          setRunning(true)
          setProgress(result.run?.progress ?? null)
          await new Promise((resolve) => window.setTimeout(resolve, POLL_MS))
          continue
        }
        setRunning(false)
        setProgress(null)
        if (result.run?.status === 'FAILED') setError(result.run.error || 'Gợi ý nhãn không chạy xong.')
        const grouped = new Map<string, LessonSkillSuggestion[]>()
        for (const row of result.suggestions) grouped.set(row.lessonId, [...(grouped.get(row.lessonId) ?? []), row])
        setByLesson(grouped)
        setKept(new Set([...grouped.values()].flatMap(keptAtFirst)))
        shown.current([...new Set(result.suggestions.map((row) => row.chapterId))])
        return
      }
    } catch (reason) {
      if (!mounted.current) return
      setRunning(false)
      setError(crudError(reason))
    }
  }, [courseId])

  // A run started earlier (another tab, a reload) is picked up and followed.
  useEffect(() => {
    if (!enabled) return
    void getSkillSuggestions(courseId, 'PENDING')
      .then((result) => {
        if (mounted.current && isRunning(result.run)) void follow()
      })
      .catch(() => undefined)
  }, [courseId, enabled, follow])

  async function start() {
    if (running || saving) return
    setError('')
    setRunning(true)
    try {
      await startSkillSuggestions(courseId)
      await follow()
    } catch (reason) {
      setRunning(false)
      setError(crudError(reason))
    }
  }

  function setLessonKept(lessonId: string, codes: string[]) {
    const rows = byLesson.get(lessonId) ?? []
    setKept((old) => {
      const next = new Set(old)
      for (const row of rows) {
        if (codes.includes(row.skillCode)) next.add(row.id)
        else next.delete(row.id)
      }
      return next
    })
  }

  /**
   * Saves every suggestion shown: kept ones accepted, the rest rejected. One a lesson refuses stays on screen with the
   * reason; the others are saved. Returns the chapters whose lessons changed.
   */
  async function save(): Promise<string[]> {
    if (saving) return []
    setSaving(true)
    setError('')
    const chapters = new Set<string>()
    const left = new Map<string, LessonSkillSuggestion[]>()
    let failure = ''
    for (const [lessonId, rows] of byLesson) {
      for (const row of rows) {
        try {
          if (kept.has(row.id)) await acceptSkillSuggestion(row.id)
          else await rejectSkillSuggestion(row.id)
          chapters.add(row.chapterId)
        } catch (reason) {
          left.set(lessonId, [...(left.get(lessonId) ?? []), row])
          failure ||= `${row.lessonTitle}: ${crudError(reason)}`
        }
      }
    }
    setByLesson(left)
    setKept((old) => new Set([...old].filter((id) => [...left.values()].flat().some((row) => row.id === id))))
    if (failure) setError(`Chưa lưu được một số nhãn. ${failure}`)
    setSaving(false)
    return [...chapters]
  }

  function discard() {
    setByLesson(new Map())
    setKept(new Set())
    setError('')
  }

  const keptCodes = (lessonId: string) =>
    (byLesson.get(lessonId) ?? []).filter((row) => kept.has(row.id)).map((row) => row.skillCode)

  return {
    running,
    progress,
    saving,
    error,
    byLesson,
    keptCount: kept.size,
    keptCodes,
    setLessonKept,
    start,
    save,
    discard,
  }
}
