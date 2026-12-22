import { useState } from 'react'
import Button from '../../console/button'
import Status from '../../console/status'
import { Skeleton } from '../../tailgrids/core/skeleton'
import { useScheduleResource } from '../../../hooks/useScheduleResource'
import { getLessonLabels } from '../../../services/lessonLabelService'
import LessonSkillsDialog from './lesson-skills-dialog'

/** The lesson's skills in its form, main one first; saved on their own, apart from the form. */
export default function LessonSkillsField({ lessonId, categoryId }: { lessonId: string; categoryId: string | null }) {
  const resource = useScheduleResource(`lesson-form-skills:${lessonId}`, () => getLessonLabels(lessonId))
  const [editing, setEditing] = useState(false)
  const skills = [...(resource.data?.skills ?? [])].sort((a, b) => Number(b.primary) - Number(a.primary))
  return (
    <div className="flex flex-wrap items-center gap-2">
      {resource.status === 'loading' ? (
        <Skeleton className="h-6 w-40" />
      ) : resource.status !== 'ready' ? (
        <span role="alert" className="text-sm text-danger">
          {resource.errorMessage || 'Không thể tải kỹ năng của bài.'}
        </span>
      ) : skills.length === 0 ? (
        <span className="text-sm text-text-tertiary">Chưa gắn kỹ năng.</span>
      ) : (
        skills.map((skill) => (
          <Status key={skill.code} tone={skill.primary ? 'info' : 'neutral'}>
            {skill.code} · {skill.nameVi ?? 'Không còn trong bộ nhãn'}
            {skill.primary ? ' (chính)' : ''}
          </Status>
        ))
      )}
      <Button size="sm" appearance="outline" onClick={() => setEditing(true)}>
        {skills.length > 0 ? 'Sửa kỹ năng' : 'Gắn kỹ năng'}
      </Button>
      {editing && (
        <LessonSkillsDialog
          lessonId={lessonId}
          categoryId={categoryId}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            resource.reload()
          }}
        />
      )}
    </div>
  )
}
