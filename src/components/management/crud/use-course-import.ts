import { useRef, useState } from 'react'
import {
  COURSE_TEMPLATE_FILE_NAME,
  downloadCourseTemplate,
  importCourseWorkbook,
  type CourseImportReport,
} from '../../../services/courseImportService'
import { crudError } from './crud-errors'

/** Which request is running, so the dialog can disable its buttons and name what it waits for. */
export type CourseImportStage = 'template' | 'check' | 'save'

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()
  // Revoked later: some browsers read the URL after click() has returned.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** The workbook of the course import dialog: its file, the report of the last run and the runs themselves. */
export default function useCourseImport(onImported: () => void) {
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<CourseImportReport | null>(null)
  const [stage, setStage] = useState<CourseImportStage | null>(null)
  const [error, setError] = useState('')
  // A second click while a run is going would send the same file again and import it twice.
  const running = useRef(false)

  /** Another file: the report of the previous one says nothing about this one. */
  function pick(next: File | null) {
    setFile(next)
    setReport(null)
    setError('')
  }

  async function run(next: CourseImportStage, work: () => Promise<void>) {
    if (running.current) return
    running.current = true
    setStage(next)
    setError('')
    try {
      await work()
    } catch (err) {
      setError(crudError(err))
    } finally {
      running.current = false
      setStage(null)
    }
  }

  async function downloadTemplate() {
    await run('template', async () => saveBlob(await downloadCourseTemplate(), COURSE_TEMPLATE_FILE_NAME))
  }

  /** Checks the file and keeps nothing; a file with errors comes back with them. */
  async function check() {
    if (!file) return
    await run('check', async () => setReport(await importCourseWorkbook(file, false)))
  }

  /** Imports the checked file; the page behind reloads once the server has kept the courses. */
  async function save() {
    if (!file) return
    await run('save', async () => {
      const saved = await importCourseWorkbook(file, true)
      setReport(saved)
      if (saved.saved) onImported()
    })
  }

  return {
    file,
    pick,
    report,
    stage,
    busy: stage !== null,
    error,
    downloadTemplate,
    check,
    save,
  }
}
