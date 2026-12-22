import { useRef, useState, type ChangeEvent } from 'react'
import Button from '../console/button'
import Notice from '../console/notice'
import { removeTeacherPortrait, uploadTeacherPortrait } from '../../services/userService'
import styles from './teacher-portrait-panel.module.css'

const TYPES = ['image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

interface TeacherPortraitPanelProps {
  teacherId: string
  portraitUrl: string | null | undefined
  canEdit: boolean
}

/** The teacher's full-body cutout that class thumbnails show, on a checkerboard so its transparency is visible. */
export default function TeacherPortraitPanel({ teacherId, portraitUrl, canEdit }: TeacherPortraitPanelProps) {
  const input = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(portraitUrl ?? null)
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null)
  const [error, setError] = useState('')

  const run = async (kind: 'upload' | 'remove', action: () => Promise<{ portraitUrl?: string | null }>) => {
    setBusy(kind)
    setError('')
    try {
      setUrl((await action()).portraitUrl ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu ảnh toàn thân.')
    } finally {
      setBusy(null)
    }
  }

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!TYPES.includes(file.type)) return setError('Ảnh toàn thân cần là PNG hoặc WebP nền trong suốt.')
    if (file.size > MAX_BYTES) return setError('Ảnh toàn thân tối đa 5 MB.')
    void run('upload', () => uploadTeacherPortrait(teacherId, file))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={styles.stage}>
        {url
          ? <img src={url} alt="Ảnh toàn thân của giảng viên" className={styles.portrait} />
          : <p className={`${styles.empty} m-0 text-sm text-text-tertiary`}>Chưa có ảnh toàn thân</p>}
      </div>
      {canEdit && <>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => input.current?.click()} disabled={busy !== null}>
            {busy === 'upload' ? 'Đang tải lên...' : url ? 'Đổi ảnh' : 'Tải ảnh lên'}
          </Button>
          {url && <Button appearance="outline" onClick={() => void run('remove', () => removeTeacherPortrait(teacherId))} disabled={busy !== null}>
            {busy === 'remove' ? 'Đang gỡ...' : 'Gỡ ảnh'}
          </Button>}
          <input ref={input} type="file" accept={TYPES.join(',')} hidden aria-label="Chọn ảnh toàn thân" onChange={choose} />
        </div>
        <p className="m-0 text-xs text-text-tertiary">PNG hoặc WebP nền trong suốt, tối đa 5 MB.</p>
      </>}
      {error && <Notice tone="danger">{error}</Notice>}
    </div>
  )
}
