import { useRef, useState, type RefObject } from 'react'
import Button from '../../console/button'
import ConsoleDialog from '../../console/dialog'
import Notice from '../../console/notice'
import { fieldControlClass } from '../../console/form-field'
import { Checkbox } from '../../tailgrids/core/checkbox'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { Plus, Trash2 } from '../../console/icons'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getVideoPreviewUrl } from '../../../services/videoLibraryService'
import { getLessonLabels, replaceVideoLabels } from '../../../services/lessonLabelService'
import type { LessonLabelsResponse, LessonVideoLabels } from '../../../types/lessonLabels'
import { crudError } from './crud-errors'

interface Props {
  lessonId: string
  videoId: string
  onClose: () => void
  /** Opens the lesson's skills, which the micro-skills come from. */
  onPickSkills: () => void
}

interface MarkerRow {
  key: number
  time: string
  title: string
  microSkillCode: string
}

/** "1:05" or "65" → 65 seconds; null when it is not a time. */
function parseVideoTime(value: string): number | null {
  const text = value.trim()
  if (/^\d+$/.test(text)) return Number(text)
  const match = /^(\d+):([0-5]\d)$/.exec(text)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

function formatVideoTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

let nextKey = 1

/** Plays the video beside its labels, so a marker can be taken from the second being watched. */
function LabelledVideoPlayer({ fileId, title, playerRef }: {
  fileId: string
  title: string
  playerRef: RefObject<HTMLVideoElement | null>
}) {
  const resource = useScheduleResource(`video-preview:${fileId}`, () => getVideoPreviewUrl(fileId))
  const [failed, setFailed] = useState(false)
  if (resource.status === 'loading' || resource.status === 'idle') return <Skeleton className="aspect-video w-full rounded-lg" />
  if (failed || !resource.data)
    return <Notice tone="warning">Không phát được video này. Bạn vẫn bấm “Thêm mốc” rồi gõ thời gian được, ví dụ 0:25.</Notice>
  return (
    <div>
      <video ref={playerRef} controls playsInline preload="metadata" src={resource.data.url} aria-label={`Video ${title}`}
        className="mx-auto aspect-video max-h-52 w-full rounded-lg bg-black" onError={() => setFailed(true)} />
      <p className="mt-1 text-xs text-text-tertiary">Tua video tới đoạn cần rồi bấm “Thêm mốc”: mốc lấy đúng giây đang xem.</p>
    </div>
  )
}

/**
 * One video's labels: the micro-skills the whole video practises, and the points in it worth jumping back to.
 * A student who picks a wrong answer labelled with a micro-skill is sent to the marker of that micro-skill.
 */
function VideoLabelsForm({ labels, video, onSaved }: {
  labels: LessonLabelsResponse
  video: LessonVideoLabels
  onSaved: (labels: LessonLabelsResponse) => void
}) {
  const microSkills = labels.skills.flatMap((skill) => skill.microSkills.map((micro) => ({ ...micro, skillCode: skill.code })))
  const [picked, setPicked] = useState(video.microSkills.map((micro) => micro.code))
  const [markers, setMarkers] = useState<MarkerRow[]>(() => video.markers.map((marker) => ({
    key: nextKey++, time: formatVideoTime(marker.second), title: marker.title, microSkillCode: marker.microSkillCode,
  })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const player = useRef<HTMLVideoElement>(null)

  /** A new marker starts at the second being watched, when the video plays here. */
  const addMarker = () => {
    const second = Math.floor(player.current?.currentTime ?? 0)
    setSaved(false)
    setMarkers((rows) => [...rows, { key: nextKey++, time: second > 0 ? formatVideoTime(second) : '', title: '', microSkillCode: '' }])
  }

  const change = (key: number, patch: Partial<MarkerRow>) => {
    setSaved(false)
    setMarkers((rows) => rows.map((row) => row.key === key ? { ...row, ...patch } : row))
  }

  async function save() {
    setError('')
    setSaved(false)
    const body = []
    for (const [index, row] of markers.entries()) {
      const second = parseVideoTime(row.time)
      if (second === null) return setError(`Mốc ${index + 1}: thời điểm phải dạng phút:giây, ví dụ 1:05.`)
      if (video.durationSeconds != null && second > video.durationSeconds)
        return setError(`Mốc ${index + 1}: video chỉ dài ${formatVideoTime(video.durationSeconds)}.`)
      if (!row.title.trim()) return setError(`Mốc ${index + 1}: nhập tiêu đề.`)
      if (!row.microSkillCode) return setError(`Mốc ${index + 1}: chọn micro skill.`)
      body.push({ second, title: row.title.trim(), microSkillCode: row.microSkillCode })
    }
    setBusy(true)
    try {
      onSaved(await replaceVideoLabels(labels.lessonId, video.videoId, { microSkills: picked, markers: body }))
      setSaved(true)
    } catch (reason) {
      setError(crudError(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-card-border p-3" aria-label={`Nhãn video ${video.title}`}>
      <h3 className="text-sm font-semibold text-text-primary">
        {video.title}
        {video.durationSeconds != null && <span className="ml-2 font-normal text-text-tertiary">{formatVideoTime(video.durationSeconds)}</span>}
      </h3>
      {video.fileId && <LabelledVideoPlayer fileId={video.fileId} title={video.title} playerRef={player} />}
      {error && <Notice tone="danger">{error}</Notice>}
      {saved && <Notice>Đã lưu nhãn video.</Notice>}

      <div>
        <p className="mb-1.5 text-xs font-medium text-text-secondary">Micro skill cả video luyện</p>
        <ul className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
          {microSkills.map((micro) => (
            <li key={micro.code}>
              <Checkbox
                className="items-start text-sm text-text-primary"
                isSelected={picked.includes(micro.code)}
                isDisabled={busy}
                onChange={(checked) => {
                  setSaved(false)
                  setPicked((old) => checked ? [...old, micro.code] : old.filter((code) => code !== micro.code))
                }}
              >
                <span><span className="mr-1.5 font-mono text-xs text-text-tertiary">{micro.code}</span>{micro.nameVi}</span>
              </Checkbox>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-text-secondary">Mốc thời gian (học sinh làm sai sẽ được đưa tới đây)</p>
        {markers.length === 0 && <p className="text-xs text-text-tertiary">Chưa có mốc nào.</p>}
        <ul className="flex flex-col gap-2">
          {markers.map((row, index) => (
            <li key={row.key} className="flex flex-wrap items-center gap-2">
              <input aria-label={`Thời điểm mốc ${index + 1}`} className={`${fieldControlClass} !w-20 !px-2`} placeholder="0:30"
                value={row.time} disabled={busy} onChange={(event) => change(row.key, { time: event.target.value })} />
              <input aria-label={`Tiêu đề mốc ${index + 1}`} className={`${fieldControlClass} min-w-40 flex-1`} placeholder="Tiêu đề"
                value={row.title} maxLength={255} disabled={busy} onChange={(event) => change(row.key, { title: event.target.value })} />
              <select aria-label={`Micro skill mốc ${index + 1}`} className={`${fieldControlClass} !w-56`} value={row.microSkillCode} disabled={busy}
                onChange={(event) => {
                  const micro = microSkills.find((item) => item.code === event.target.value)
                  change(row.key, { microSkillCode: event.target.value, title: row.title || micro?.nameVi || '' })
                }}>
                <option value="">Chọn micro skill</option>
                {microSkills.map((micro) => <option key={micro.code} value={micro.code}>{micro.code} · {micro.nameVi}</option>)}
              </select>
              <Button type="button" size="sm" appearance="ghost" disabled={busy} aria-label={`Xoá mốc ${index + 1}`}
                onClick={() => { setSaved(false); setMarkers((rows) => rows.filter((item) => item.key !== row.key)) }}>
                <Trash2 size={16} />
              </Button>
            </li>
          ))}
        </ul>
        <Button type="button" size="sm" appearance="outline" className="mt-2" disabled={busy}
          onClick={addMarker}>
          <Plus size={16} />Thêm mốc
        </Button>
      </div>

      <div className="flex justify-end">
        <Button type="button" onClick={() => void save()} disabled={busy}>{busy ? 'Đang lưu...' : 'Lưu nhãn video'}</Button>
      </div>
    </section>
  )
}

export default function LessonVideoLabelsDialog({ lessonId, videoId, onClose, onPickSkills }: Props) {
  const resource = useScheduleResource(`lesson-video-labels:${lessonId}`, () => getLessonLabels(lessonId))
  const labels = resource.data
  const video = labels?.videos.find((item) => item.videoId === videoId)
  return (
    <ConsoleDialog open title="Micro skill và mốc thời gian của video" maxWidth={820} onClose={onClose}
      description={labels ? labels.lessonTitle : undefined}
      footer={<Button appearance="outline" onClick={onClose}>Đóng</Button>}>
      {resource.status === 'loading' && <div className="flex flex-col gap-3"><Skeleton className="h-8 w-full" /><Skeleton className="h-24 w-full" /></div>}
      {resource.status !== 'ready' && resource.status !== 'loading' && <Notice tone="danger">{resource.errorMessage || 'Không thể tải nhãn bài học.'}</Notice>}
      {labels && (
        !video ? <Notice tone="warning">Video này không còn trong bài học.</Notice> :
          labels.skills.length === 0 ? (
            <Notice tone="warning">
              Bài học chưa có kỹ năng. Micro skill của video nằm trong kỹ năng của bài, nên chọn kỹ năng trước.
              <Button size="sm" onClick={onPickSkills}>Chọn kỹ năng cho bài</Button>
            </Notice>
          ) :
            <VideoLabelsForm labels={labels} video={video} onSaved={(next) => resource.replace(next)} />
      )}
    </ConsoleDialog>
  )
}
