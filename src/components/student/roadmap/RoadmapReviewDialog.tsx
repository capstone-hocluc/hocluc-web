import { useState } from 'react'
import Button from '../../ui/Button'
import Modal from '../../ui/Modal'
import { ArrowRight, Info, Sparkles, RotateCcw } from '../../console/icons'
import type { RoadmapReviewItem, StudentWeakSkill } from '../../../services/roadmapService'
import RoadmapSkillAccordion from './RoadmapSkillAccordion'

export default function RoadmapReviewDialog({ weakSkills, reviewQueue, onOpenLesson, onOpenQuiz }: {
  weakSkills: StudentWeakSkill[]
  reviewQueue: RoadmapReviewItem[]
  onOpenLesson: (courseId: string, lessonId: string) => void
  onOpenQuiz: (quizId: string) => void
}) {
  const [open, setOpen] = useState<'weak' | 'review' | null>(null)
  if (!weakSkills.length && !reviewQueue.length) return null
  const openLesson = (courseId: string, lessonId: string) => {
    setOpen(null)
    onOpenLesson(courseId, lessonId)
  }
  const openQuiz = (quizId: string) => {
    setOpen(null)
    onOpenQuiz(quizId)
  }
  return <>
    <div className="grid gap-2">
      {weakSkills.length > 0 && <Button appearance="outline" shape="pill" className="justify-between border-[#efd680] bg-[#fff6d4] text-text-heading hover:border-[#dfbd50] hover:bg-[#ffedaf] hover:text-text-heading focus-visible:outline-[#dfbd50] dark:bg-surface dark:hover:bg-surface-brand" onClick={() => setOpen('weak')}>
        <span className="grid size-7 place-items-center rounded-full bg-[#ffe6a0] text-[#936b10]"><Sparkles size={16} /></span> Kỹ năng cần củng cố <ArrowRight size={16} className="text-[#a58227]" />
      </Button>}
      {reviewQueue.length > 0 && <Button appearance="outline" shape="pill" className="justify-between border-[#b9d9ef] bg-[#eef8ff] text-text-heading hover:border-[#8bc4ea] hover:bg-[#dff1ff] hover:text-text-heading focus-visible:outline-[#8bc4ea] dark:bg-surface dark:hover:bg-surface-brand" onClick={() => setOpen('review')}>
        <span className="grid size-7 place-items-center rounded-full bg-[#d5edff] text-[#2679b8]"><RotateCcw size={16} /></span> Kỹ năng cần ôn tập <ArrowRight size={16} className="text-[#3586c2]" />
      </Button>}
    </div>
    <Modal open={open !== null} onClose={() => setOpen(null)} title={open === 'weak' ? 'Kỹ năng cần củng cố' : 'Kỹ năng cần ôn tập'} maxWidth={520}
      className="max-h-[70vh] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 rounded-[20px] p-5 max-[560px]:p-4 [&>h2]:pr-6 [&>h2]:font-bold">
      <div className="min-h-0 overflow-y-auto overscroll-contain pr-1">
        {open && <RoadmapSkillAccordion key={open} mode={open} weakSkills={weakSkills} reviewQueue={reviewQueue}
          onOpenLesson={openLesson} onOpenQuiz={openQuiz} />}
      </div>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-text-secondary">
        <Info size={15} className="mt-0.5 shrink-0" />
        {open === 'weak' ? 'Chọn môn học để xem chi tiết các kỹ năng cần củng cố.' : 'Chọn môn học để xem kỹ năng và nguy cơ quên cần ôn tập.'}
      </p>
    </Modal>
  </>
}
