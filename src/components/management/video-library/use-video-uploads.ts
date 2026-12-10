import { useEffect, useRef, useState } from 'react'
import { uploadLibraryVideo } from '../../../services/fileService'
import { getErrorMessage } from '../../../lib/errors'

export interface VideoUpload {
  id: number
  name: string
  percent: number
  error: string | null
}

/** Uploads picked videos into the library one by one, keeping a progress row per file. */
export function useVideoUploads(onUploaded: () => void) {
  const [uploads, setUploads] = useState<VideoUpload[]>([])
  const queue = useRef<File[]>([])
  const running = useRef(false)
  const nextId = useRef(0)
  const done = useRef(onUploaded)
  useEffect(() => {
    done.current = onUploaded
  }, [onUploaded])

  async function run() {
    if (running.current) return
    running.current = true
    try {
      while (queue.current.length > 0) {
        const file = queue.current.shift()!
        const id = ++nextId.current
        setUploads((old) => [...old, { id, name: file.name, percent: 0, error: null }])
        try {
          await uploadLibraryVideo(file, (fraction) =>
            setUploads((old) =>
              old.map((item) =>
                item.id === id ? { ...item, percent: Math.round(fraction * 100) } : item
              )
            )
          )
          setUploads((old) => old.filter((item) => item.id !== id))
          done.current()
        } catch (error) {
          setUploads((old) =>
            old.map((item) => (item.id === id ? { ...item, error: getErrorMessage(error) } : item))
          )
        }
      }
    } finally {
      running.current = false
    }
  }

  return {
    uploads,
    start: (files: File[]) => {
      queue.current.push(...files)
      void run()
    },
    dismiss: (id: number) => setUploads((old) => old.filter((item) => item.id !== id)),
  }
}
