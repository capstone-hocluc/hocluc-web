import { useMemo, useState } from 'react'
import { useInfiniteList } from '../../../../hooks/useInfiniteList'
import { useScheduleResource } from '../../../../hooks/useScheduleResource'
import {
  getCourseTeacherChoices,
  type CourseTeacherChoice,
} from '../../../../services/courseAdminService'

export interface PickedTeacher {
  id: string
  primary: boolean
}

const EMPTY_CHOICES: CourseTeacherChoice[] = []
const PAGE_SIZE = 16

const fold = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase()

function teachesSubject(teacher: CourseTeacherChoice, subjectId: string | null) {
  return teacher.subjects.some((subject) => subject.id === subjectId)
}

export function useCourseTeacherChoices(
  subjectId: string | null,
  value: PickedTeacher[],
  onChange: (teachers: PickedTeacher[]) => void
) {
  const choices = useScheduleResource('course-teacher-choices', getCourseTeacherChoices)
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<'subject' | 'all'>('subject')
  const bySubject = !!subjectId && scope === 'subject'
  const all = choices.data ?? EMPTY_CHOICES
  const wanted = fold(query.trim())
  const matching = useMemo(
    () =>
      all
        .filter(
          (teacher) =>
            (!bySubject || teachesSubject(teacher, subjectId)) &&
            (!wanted ||
              fold(teacher.name).includes(wanted) ||
              fold(teacher.email).includes(wanted) ||
              teacher.subjects.some((subject) => fold(subject.name).includes(wanted)))
        )
        .sort(
          (a, b) => Number(teachesSubject(b, subjectId)) - Number(teachesSubject(a, subjectId))
        ),
    [all, bySubject, subjectId, wanted]
  )
  // The endpoint returns subject data in one response. Page the rendered rows locally.
  const list = useInfiniteList(matching, async (page) => {
    const end = (page + 1) * PAGE_SIZE
    return { content: matching.slice(page * PAGE_SIZE, end), last: end >= matching.length }
  })

  const picked = new Set(value.map((teacher) => teacher.id))
  const free = all.filter((teacher) => !picked.has(teacher.id))

  function add(id: string) {
    onChange([...value, { id, primary: value.length === 0 }])
  }

  function remove(id: string) {
    const rest = value.filter((teacher) => teacher.id !== id)
    if (rest.length && !rest.some((teacher) => teacher.primary)) {
      rest[0] = { ...rest[0], primary: true }
    }
    onChange(rest)
  }

  function makePrimary(id: string) {
    onChange(value.map((teacher) => ({ ...teacher, primary: teacher.id === id })))
  }

  return {
    choices,
    query,
    setQuery,
    scope,
    setScope,
    bySubject,
    all,
    byId: new Map(all.map((teacher) => [teacher.id, teacher])),
    teachesSubject: (teacher: CourseTeacherChoice) => teachesSubject(teacher, subjectId),
    free,
    ofSubject: free.filter((teacher) => teachesSubject(teacher, subjectId)),
    list,
    candidates: list.content.filter((teacher) => !picked.has(teacher.id)),
    add,
    remove,
    makePrimary,
  }
}
