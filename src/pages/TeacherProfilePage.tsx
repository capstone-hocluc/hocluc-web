import { useEffect, useState } from 'react'
import Button from '../components/console/button'
import { RefreshCw } from '../components/console/icons'
import Notice from '../components/console/notice'
import LandingLink from '../components/landing-page/LandingLink'
import { PublicFooter, PublicHeader } from '../components/landing-page/PublicChrome'
import TeacherDocumentViewerDialog from '../components/teacher-profile/TeacherDocumentViewerDialog'
import TeacherProfileBody from '../components/teacher-profile/TeacherProfileBody'
import TeacherProfileNotFound from '../components/teacher-profile/TeacherProfileNotFound'
import TeacherProfileSkeleton from '../components/teacher-profile/TeacherProfileSkeleton'
import { ApiError, getAccessToken, restoreCookieSession } from '../lib/api'
import { loginPathFor } from '../lib/auth-return-to'
import { getErrorMessage } from '../lib/errors'
import type {
  PublicTeacherDocument,
  PublicTeacherProfile,
} from '../services/teacherDocumentService'
import { getTeacherProfile } from '../services/teacherService'
import '../styles/landing/landing-page.css'
import '../styles/landing/course-page.css'

interface TeacherProfilePageProps {
  teacherId: string
  onBackToHome: () => void
}

type PageStatus = 'loading' | 'ready' | 'not-found' | 'error'

export default function TeacherProfilePage({
  teacherId,
  onBackToHome,
}: TeacherProfilePageProps) {
  const [profile, setProfile] = useState<PublicTeacherProfile | null>(null)
  const [status, setStatus] = useState<PageStatus>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [viewingDocument, setViewingDocument] = useState<PublicTeacherDocument | null>(null)

  useEffect(() => {
    let cancelled = false
    restoreCookieSession()
      .catch(() => null)
      .then(() => getTeacherProfile(teacherId))
      .then((response) => {
        if (cancelled) return
        if (!response.data) {
          setStatus('not-found')
          return
        }
        setProfile(response.data)
        setStatus('ready')
      })
      .catch((error) => {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 404) {
          setStatus('not-found')
          return
        }
        setErrorMessage(getErrorMessage(error))
        setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [teacherId, reloadKey])

  const handleViewDocument = (document: PublicTeacherDocument) => {
    if (!getAccessToken()) {
      window.dispatchEvent(
        new CustomEvent('hl-navigate', {
          detail: { path: loginPathFor(`/teachers/${encodeURIComponent(teacherId)}`) },
        })
      )
      return
    }
    setViewingDocument(document)
  }

  return (
    <>
      <PublicHeader />
      <div className="landing-page course-page">
        <main id="main" className="container py-8 pb-16">
          {status === 'loading' && <TeacherProfileSkeleton />}

          {status === 'not-found' && (
            <TeacherProfileNotFound onBackToHome={onBackToHome} />
          )}

          {status === 'error' && (
            <Notice tone="danger">
              <span>{errorMessage || 'Không tải được hồ sơ giảng viên.'}</span>
              <Button
                size="sm"
                appearance="outline"
                onClick={() => {
                  setStatus('loading')
                  setReloadKey((count) => count + 1)
                }}
              >
                <RefreshCw size={14} />
                Thử lại
              </Button>
            </Notice>
          )}

          {status === 'ready' && profile && (
            <div className="space-y-6">
              <nav className="cd-breadcrumb pt-0!" aria-label="Breadcrumb">
                <LandingLink href="/">Trang chủ</LandingLink>
                <span aria-hidden="true">/</span>
                <span>Giảng viên</span>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{profile.name}</span>
              </nav>

              <TeacherProfileBody
                profile={profile}
                onViewDocument={handleViewDocument}
              />
            </div>
          )}
        </main>
      </div>
      <PublicFooter />

      {profile && (
        <TeacherDocumentViewerDialog
          teacherId={profile.id}
          document={viewingDocument}
          onClose={() => setViewingDocument(null)}
        />
      )}
    </>
  )
}
