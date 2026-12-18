import { useState } from 'react'
import Button from '../../console/button'
import Status from '../../console/status'
import { ChevronDown, ChevronRight, Pencil, Trash2 } from '../../console/icons'
import { IconAction } from '../../console/icon-action'
import { fieldControlClass } from '../../console/form-field'
import LessonMarkdown from '../../lesson/LessonMarkdown'
import {
  ConsoleTabs,
  ConsoleSubTabsList,
  ConsoleSubTabsTrigger,
  ConsoleTabsContent,
} from '../../console/tabs'
import { cn } from '../../../lib/cn'
import type {
  CourseContentDraft,
  ImportedChapter,
  ImportedLesson,
} from '../../../services/courseContentImportService'
import DragHandle from './drag-handle'
import { arrayMove, useDragReorder } from './use-drag-reorder'
import { moved, videoState, type VideoFiles } from './course-content-draft'
import DraftSkillChips from './draft-skill-chips'

const VIDEO_STATUS = {
  link: null,
  file: null,
  'missing-file': { tone: 'warning', text: 'Thiếu file' },
  none: { tone: 'warning', text: 'Chưa có video' },
} as const

const chapterKey = (chapter: number) => `c${chapter}`
const lessonKey = (chapter: number, lesson: number) => `c${chapter}-l${lesson}`

/** Puts the row dragged from `from` where `to` is, keeping the rows' drag ids in step with the list. */
function reorder<T>(list: T[], ids: string[], from: string, to: string): T[] {
  return arrayMove(ids, from, to).map((id) => list[ids.indexOf(id)])
}

/** The lesson type and any content still needed before publication. */
function lessonMeta(lesson: ImportedLesson, files: VideoFiles) {
  if (lesson.type === 'TEXT')
    return {
      kind: 'Bài đọc',
      warning: lesson.content?.trim() ? null : 'Chưa có nội dung',
    }
  return {
    kind: lesson.video ? `Video · ${lesson.video}` : 'Video',
    warning: VIDEO_STATUS[videoState(lesson, files)]?.text ?? null,
  }
}

/** A name shown as text; the pencil turns it into an input, and Enter or leaving the field ends it. */
function EditableText({
  value,
  label,
  editing,
  onDone,
  onChange,
  className,
}: {
  value: string
  label: string
  editing: boolean
  onDone: () => void
  onChange: (value: string) => void
  className?: string
}) {
  if (!editing) return <span className={cn('truncate', className)}>{value || 'Chưa có tên'}</span>
  return (
    <input
      autoFocus
      aria-label={label}
      value={value}
      maxLength={2000}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onDone}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault()
          onDone()
        }
      }}
      className={cn(fieldControlClass, 'h-9 w-full')}
      placeholder="Nhập tên"
    />
  )
}

/**
 * The read workbook laid out like a saved course's content: chapters open onto their lessons, a name
 * changes with its pencil, rows reorder by dragging their handle. Nothing is saved here.
 */
export default function CourseContentPreview({
  draft,
  files,
  disabled,
  onChange,
  defaultTab = 'chapters',
  appending = false,
}: {
  draft: CourseContentDraft
  files: VideoFiles
  disabled?: boolean
  onChange: (draft: CourseContentDraft) => void
  defaultTab?: 'chapters' | 'outcomes'
  appending?: boolean
}) {
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set())
  const [editing, setEditing] = useState<string | null>(null)
  const [previewLesson, setPreviewLesson] = useState<ImportedLesson | null>(null)
  const busy = !!disabled
  const done = () => setEditing(null)

  const setChapters = (chapters: ImportedChapter[]) => {
    onChange({ ...draft, chapters })
  }
  const setChapter = (index: number, chapter: ImportedChapter) =>
    setChapters(draft.chapters.map((old, i) => (i === index ? chapter : old)))
  const setLessons = (index: number, lessons: ImportedLesson[]) =>
    setChapter(index, { ...draft.chapters[index], lessons })

  const chapterIds = draft.chapters.map((_, i) => chapterKey(i))
  // Open chapters follow their position, so moving or removing a chapter closes them all.
  const reshape = (chapters: ImportedChapter[]) => {
    setChapters(chapters)
    setOpen(new Set())
  }
  const chapterDrag = useDragReorder(
    (from, to) => reshape(reorder(draft.chapters, chapterIds, from, to)),
    (id, step) => reshape(moved(draft.chapters, chapterIds.indexOf(id), step))
  )
  // A lesson only moves within its own chapter.
  const chapterOf = (id: string) => Number(id.slice(1, id.indexOf('-')))
  const lessonIds = (chapter: number) =>
    draft.chapters[chapter].lessons.map((_, l) => lessonKey(chapter, l))
  const lessonDrag = useDragReorder(
    (from, to) => {
      const c = chapterOf(from)
      if (c !== chapterOf(to)) return
      setLessons(c, reorder(draft.chapters[c].lessons, lessonIds(c), from, to))
    },
    (id, step) => {
      const c = chapterOf(id)
      setLessons(c, moved(draft.chapters[c].lessons, lessonIds(c).indexOf(id), step))
    }
  )

  const toggle = (index: number) =>
    setOpen((old) => {
      const next = new Set(old)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })

  return (
    <ConsoleTabs defaultValue={defaultTab} className="flex flex-col">
      <ConsoleSubTabsList aria-label="Nội dung đã nhập">
        <ConsoleSubTabsTrigger value="chapters">
          Chương &amp; bài học ({draft.chapters.length})
        </ConsoleSubTabsTrigger>
        <ConsoleSubTabsTrigger value="outcomes">
          Mục tiêu đạt được ({draft.outcomes.length})
        </ConsoleSubTabsTrigger>
      </ConsoleSubTabsList>

      <ConsoleTabsContent value="chapters">
        <ol className="divide-y divide-card-border">
          {draft.chapters.map((chapter, index) => {
            const id = chapterKey(index)
            const incomplete = chapter.lessons.filter((lesson) => lessonMeta(lesson, files).warning)
            return (
              <li
                key={id}
                {...chapterDrag.rowProps(id)}
                className={cn(chapterDrag.rowProps(id).className, 'py-3 first:pt-0 last:pb-0')}
              >
                <div className="flex items-center gap-2">
                  <DragHandle {...chapterDrag.handleProps(id, `chương ${chapter.title}`, busy)} />
                  <Button
                    size="icon"
                    appearance="ghost"
                    aria-label={
                      open.has(index) ? `Thu gọn ${chapter.title}` : `Mở ${chapter.title}`
                    }
                    onClick={() => toggle(index)}
                  >
                    {open.has(index) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </Button>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <EditableText
                      value={chapter.title}
                      label={`Tên chương ${index + 1}`}
                      editing={editing === id}
                      onDone={done}
                      onChange={(title) => setChapter(index, { ...chapter, title })}
                      className="font-medium text-text-primary"
                    />
                    <span className="text-xs text-text-tertiary">
                      {chapter.lessons.length} bài
                      {incomplete.length > 0 && ` · ${incomplete.length} bài thiếu nội dung hoặc video`}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconAction
                      hover="info"
                      label={`Sửa tên chương ${chapter.title}`}
                      icon={Pencil}
                      disabled={busy}
                      onClick={() => setEditing(id)}
                    />
                    <IconAction
                      label={`Xóa chương ${chapter.title}`}
                      icon={Trash2}
                      variant="danger"
                      disabled={busy}
                      onClick={() => reshape(draft.chapters.filter((_, i) => i !== index))}
                    />
                  </div>
                </div>
                {open.has(index) && (
                  <div className="mt-3 rounded-lg border border-card-border bg-card-background p-3">
                    {chapter.lessons.length === 0 ? (
                      <p className="text-sm text-text-tertiary">Chương chưa có bài học.</p>
                    ) : (
                      <ul className="divide-y divide-card-border">
                        {chapter.lessons.map((lesson, l) => {
                          const lid = lessonKey(index, l)
                          const meta = lessonMeta(lesson, files)
                          const reading = lesson.type === 'TEXT' ? lesson.content?.trim() : null
                          const showingReading = previewLesson === lesson
                          return (
                            <li
                              key={lid}
                              {...lessonDrag.rowProps(lid)}
                              className={cn(
                                lessonDrag.rowProps(lid).className,
                                'flex flex-wrap items-center gap-3 py-2 first:pt-0 last:pb-0'
                              )}
                            >
                              <DragHandle
                                {...lessonDrag.handleProps(lid, `bài học ${lesson.title}`, busy)}
                              />
                              <div className="flex min-w-0 flex-1 flex-col">
                                <EditableText
                                  value={lesson.title}
                                  label={`Tên bài ${l + 1}`}
                                  editing={editing === lid}
                                  onDone={done}
                                  onChange={(title) =>
                                    setLessons(
                                      index,
                                      chapter.lessons.map((old, i) =>
                                        i === l ? { ...old, title } : old
                                      )
                                    )
                                  }
                                  className="text-sm font-medium text-text-primary"
                                />
                                <span
                                  className="truncate text-xs text-text-tertiary"
                                  title={lesson.video ?? undefined}
                                >
                                  {meta.kind}
                                </span>
                                <div className="mt-1.5 empty:hidden">
                                  <DraftSkillChips
                                    picked={lesson.skillCodes ?? []}
                                    suggested={lesson.suggestedSkills}
                                    disabled={busy}
                                    withMain
                                    onChange={(skillCodes) =>
                                      setLessons(
                                        index,
                                        chapter.lessons.map((old, i) =>
                                          i === l ? { ...old, skillCodes } : old
                                        )
                                      )
                                    }
                                  />
                                </div>
                              </div>
                              {meta.warning && (
                                <span className="shrink-0">
                                  <Status tone="warning">{meta.warning}</Status>
                                </span>
                              )}
                              {lesson.preview && (
                                <span className="shrink-0 rounded-full border border-card-border px-2 py-0.5 text-xs text-text-tertiary">
                                  Xem trước
                                </span>
                              )}
                              <div className="flex shrink-0 items-center gap-1">
                                {reading && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    appearance="ghost"
                                    aria-expanded={showingReading}
                                    onClick={() => setPreviewLesson(showingReading ? null : lesson)}
                                  >
                                    {showingReading ? 'Ẩn nội dung' : 'Xem nội dung'}
                                  </Button>
                                )}
                                <IconAction
                                  hover="info"
                                  label={`Sửa tên bài ${lesson.title}`}
                                  icon={Pencil}
                                  disabled={busy}
                                  onClick={() => setEditing(lid)}
                                />
                                <IconAction
                                  label={`Xóa bài ${lesson.title}`}
                                  icon={Trash2}
                                  variant="danger"
                                  disabled={busy}
                                  onClick={() =>
                                    setLessons(
                                      index,
                                      chapter.lessons.filter((_, i) => i !== l)
                                    )
                                  }
                                />
                              </div>
                              {reading && showingReading && (
                                <div className="min-w-0 basis-full rounded-lg border border-card-border p-4 text-sm text-text-primary">
                                  <LessonMarkdown content={reading} />
                                </div>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </ConsoleTabsContent>

      <ConsoleTabsContent value="outcomes">
        {draft.outcomes.length === 0 ? (
          <p className="text-sm text-text-tertiary">File không có mục tiêu đạt được.</p>
        ) : (
          <ul className="divide-y divide-card-border">
            {draft.outcomes.map((outcome, index) => {
              const id = `o${index}`
              return (
                <li key={id} className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="w-14 shrink-0 pt-0.5 text-sm font-semibold text-text-secondary">
                    {outcome.code || (appending ? 'Tự đặt' : `CLO${index + 1}`)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <EditableText
                      value={outcome.description}
                      label={`Mô tả mục tiêu ${index + 1}`}
                      editing={editing === id}
                      onDone={done}
                      onChange={(description) =>
                        onChange({
                          ...draft,
                          outcomes: draft.outcomes.map((old, i) =>
                            i === index ? { ...old, description } : old
                          ),
                        })
                      }
                      className="text-sm text-text-primary"
                    />
                    <DraftSkillChips
                      picked={outcome.skillCodes}
                      suggested={outcome.suggestedSkills}
                      disabled={busy}
                      onChange={(skillCodes) =>
                        onChange({
                          ...draft,
                          outcomes: draft.outcomes.map((old, i) =>
                            i === index ? { ...old, skillCodes } : old
                          ),
                        })
                      }
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconAction
                      hover="info"
                      label={`Sửa mục tiêu ${index + 1}`}
                      icon={Pencil}
                      disabled={busy}
                      onClick={() => setEditing(id)}
                    />
                    <IconAction
                      label={`Xóa mục tiêu ${index + 1}`}
                      icon={Trash2}
                      variant="danger"
                      disabled={busy}
                      onClick={() =>
                        onChange({
                          ...draft,
                          outcomes: draft.outcomes.filter((_, i) => i !== index),
                        })
                      }
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </ConsoleTabsContent>
    </ConsoleTabs>
  )
}
