import { useCallback, useEffect } from 'react'
import { create } from 'zustand'
import { useCurrentUser } from './useCurrentUser'
import { getErrorMessage } from '../lib/errors'
import {
  getMyTeacherDocuments,
  type TeacherDocumentsOverview,
} from '../services/teacherDocumentService'

type DocumentsStatus = 'idle' | 'loading' | 'ready' | 'error'

interface TeacherDocumentsStore {
  ownerId: string | null
  overview: TeacherDocumentsOverview | null
  status: DocumentsStatus
  errorMessage: string
  requestSeq: number
  load: (teacherId: string, options?: { background?: boolean }) => Promise<void>
  reset: () => void
}

const useTeacherDocumentsStore = create<TeacherDocumentsStore>((set, get) => ({
  ownerId: null,
  overview: null,
  status: 'idle',
  errorMessage: '',
  requestSeq: 0,

  load: async (teacherId, options) => {
    const state = get()
    const sameOwner = state.ownerId === teacherId
    const nextSeq = state.requestSeq + 1
    const keepReady = Boolean(options?.background && sameOwner && state.overview)

    set({
      ownerId: teacherId,
      overview: sameOwner ? state.overview : null,
      status: keepReady ? 'ready' : 'loading',
      errorMessage: '',
      requestSeq: nextSeq,
    })

    try {
      const overview = await getMyTeacherDocuments()
      if (get().requestSeq !== nextSeq || get().ownerId !== teacherId) return
      set({
        ownerId: teacherId,
        overview,
        status: 'ready',
        errorMessage: '',
      })
    } catch (error) {
      if (get().requestSeq !== nextSeq || get().ownerId !== teacherId) return
      set({
        status: 'error',
        errorMessage: getErrorMessage(error),
      })
    }
  },

  reset: () =>
    set((state) => ({
      ownerId: null,
      overview: null,
      status: 'idle',
      errorMessage: '',
      requestSeq: state.requestSeq + 1,
    })),
}))

/**
 * Shared teacher-document state across TeacherDashboard and the Profile "Giấy tờ" tab
 * so uploading or deleting updates the lock state immediately without reloading.
 */
export function useTeacherDocuments() {
  const { profile } = useCurrentUser()
  const isTeacher = profile?.role === 'TEACHER'
  const teacherId = isTeacher ? profile.id : null

  const ownerId = useTeacherDocumentsStore((state) => state.ownerId)
  const overview = useTeacherDocumentsStore((state) => state.overview)
  const status = useTeacherDocumentsStore((state) => state.status)
  const errorMessage = useTeacherDocumentsStore((state) => state.errorMessage)
  const load = useTeacherDocumentsStore((state) => state.load)
  const reset = useTeacherDocumentsStore((state) => state.reset)

  useEffect(() => {
    if (!teacherId) {
      reset()
      return
    }
    const current = useTeacherDocumentsStore.getState()
    if (current.ownerId !== teacherId || current.status === 'idle') {
      void load(teacherId)
    }
  }, [teacherId, load, reset])

  const reload = useCallback(() => {
    if (!teacherId) return Promise.resolve()
    return load(teacherId)
  }, [teacherId, load])

  const refreshInBackground = useCallback(() => {
    if (!teacherId) return Promise.resolve()
    return load(teacherId, { background: true })
  }, [teacherId, load])

  const matchesOwner = Boolean(teacherId && ownerId === teacherId)
  return {
    overview: matchesOwner ? overview : null,
    status: matchesOwner ? status : teacherId ? ('loading' as const) : ('idle' as const),
    errorMessage: matchesOwner ? errorMessage : '',
    reload,
    refreshInBackground,
  }
}
