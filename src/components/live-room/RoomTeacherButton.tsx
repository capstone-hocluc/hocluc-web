import { useState } from 'react'
import Button from '../console/button'
import { UserRound } from '../console/icons'
import RoomTeacherProfileSheet from './RoomTeacherProfileSheet'

interface RoomTeacherButtonProps {
  teacherId: string | null
  teacherName: string | null
  hidden?: boolean
}

export default function RoomTeacherButton({
  teacherId,
  teacherName,
  hidden = false,
}: RoomTeacherButtonProps) {
  const [open, setOpen] = useState(false)

  if (hidden || !teacherId) return null

  return (
    <>
      <Button
        size="sm"
        appearance="outline"
        shape="pill"
        onClick={() => setOpen(true)}
      >
        <UserRound size={15} />
        <span>{teacherName ? `Giáo viên: ${teacherName}` : 'Giáo viên'}</span>
      </Button>

      <RoomTeacherProfileSheet
        key={teacherId}
        teacherId={teacherId}
        teacherName={teacherName}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
