import { useEffect, useState } from 'react'
import Button from '../console/button'
import ConsoleDialog from '../console/dialog'
import { ExternalLink, RefreshCw } from '../console/icons'
import Notice from '../console/notice'
import { Skeleton } from '../tailgrids/core/skeleton'
import { getErrorMessage } from '../../lib/errors'
import { isImageMimeType, isPdfMimeType } from '../../lib/teacher-documents'
import {
  getTeacherDocumentFile,
  type TeacherDocumentFile,
} from '../../services/teacherDocumentService'

export interface ViewableTeacherDocument {
  id: string
  title: string
  typeName: string
  issuer?: string | null
  issuedYear?: number | null
  mimeType?: string | null
}

interface TeacherDocumentViewerDialogProps {
  teacherId: string
  document: ViewableTeacherDocument | null
  onClose: () => void
}

type ViewerState =
  | { status: 'loading' }
  | { status: 'ready'; file: TeacherDocumentFile }
  | { status: 'error'; message: string }

function ViewerDialogBody({
  teacherId,
  document,
  onFileLoaded,
}: {
  teacherId: string
  document: ViewableTeacherDocument
  onFileLoaded: (file: TeacherDocumentFile | null) => void
}) {
  const [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState<ViewerState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    onFileLoaded(null)
    getTeacherDocumentFile(teacherId, document.id)
      .then((file) => {
        if (cancelled) return
        setState({ status: 'ready', file })
        onFileLoaded(file)
      })
      .catch((error) => {
        if (cancelled) return
        setState({ status: 'error', message: getErrorMessage(error) })
      })
    return () => {
      cancelled = true
    }
  }, [teacherId, document.id, reloadKey, onFileLoaded])

  if (state.status === 'loading') {
    return (
      <div role="status" aria-label="Đang tải tệp giấy tờ" className="flex flex-col gap-3">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-[60vh] w-full rounded-xl" />
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <Notice tone="danger">
        <span>{state.message}</span>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setState({ status: 'loading' })
            setReloadKey((count) => count + 1)
          }}
        >
          <RefreshCw size={14} />
          Thử lại
        </Button>
      </Notice>
    )
  }

  const mimeType = state.file.mimeType || document.mimeType
  if (isImageMimeType(mimeType)) {
    return (
      <div className="flex justify-center rounded-xl border border-card-border bg-background-gray-secondary p-3">
        <img
          src={state.file.url}
          alt={document.title}
          className="max-h-[65vh] w-auto rounded-lg object-contain"
        />
      </div>
    )
  }

  if (isPdfMimeType(mimeType)) {
    return (
      <div className="flex flex-col gap-3">
        <iframe
          src={state.file.url}
          title={document.title}
          className="h-[65vh] w-full rounded-xl border border-card-border bg-background-gray-secondary"
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-card-border p-4">
      <p className="text-sm text-text-secondary">
        Tệp <strong className="text-text-primary">{state.file.fileName}</strong> không hỗ trợ xem trực tiếp.
      </p>
      <Button asChild size="sm" appearance="outline">
        <a href={state.file.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} />
          Mở trong tab mới
        </a>
      </Button>
    </div>
  )
}

export default function TeacherDocumentViewerDialog({
  teacherId,
  document,
  onClose,
}: TeacherDocumentViewerDialogProps) {
  const [loadedFile, setLoadedFile] = useState<TeacherDocumentFile | null>(null)
  const metaParts = [document?.typeName, document?.issuer, document?.issuedYear].filter(Boolean)

  return (
    <ConsoleDialog
      open={Boolean(document)}
      onClose={() => {
        setLoadedFile(null)
        onClose()
      }}
      title={document?.title ?? 'Xem giấy tờ'}
      description={metaParts.length ? metaParts.join(' · ') : undefined}
      maxWidth={920}
      footer={
        <>
          {loadedFile && (
            <Button asChild appearance="outline">
              <a href={loadedFile.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={16} />
                Mở trong tab mới
              </a>
            </Button>
          )}
          <Button
            appearance="outline"
            onClick={() => {
              setLoadedFile(null)
              onClose()
            }}
          >
            Đóng
          </Button>
        </>
      }
    >
      {document && (
        <ViewerDialogBody
          key={`${teacherId}:${document.id}`}
          teacherId={teacherId}
          document={document}
          onFileLoaded={setLoadedFile}
        />
      )}
    </ConsoleDialog>
  )
}
