import Button from '../../components/ui/Button'
import Notice from '../../components/ui/Notice'
import StudentPageContainer from '../../components/student/layout/StudentPageContainer'
import StudentPageHeader from '../../components/student/layout/StudentPageHeader'
import StudentNextClassCard from '../../components/student/schedule/StudentNextClassCard'
import StudentAgendaCard from '../../components/student/schedule/StudentAgendaCard'
import LiveScheduleSkeleton from '../../components/console/schedule/live-schedule-skeleton'
import { useStudentSchedule } from '../../hooks/useStudentSchedule'
import { BookOpen, CalendarDays, FileText } from '../../components/console/icons'
import styles from './StudentSchedulePage.module.css'

export default function StudentSchedulePage() {
  const s = useStudentSchedule()

  return (
    <StudentPageContainer width="fluid" className="space-y-5">
      <div className={styles.banner}>
        <div className={styles.decoration} aria-hidden="true">
          <BookOpen size={58} /><FileText size={50} /><CalendarDays size={60} />
        </div>
        <StudentPageHeader className={styles.heading} title="Lịch học của bạn" description="Theo dõi các buổi học trực tiếp và lịch học sắp tới của bạn." />
      </div>

      {s.status === 'loading' ? (
        <LiveScheduleSkeleton variant="student" />
      ) : s.status === 'error' || s.status === 'forbidden' ? (
        <Notice tone={s.status === 'forbidden' ? 'warning' : 'danger'}>
          {s.errorMessage || 'Không tải được lịch học.'}
          <Button size="sm" appearance="outline" onClick={s.reload}>
            Thử lại
          </Button>
        </Notice>
      ) : (
        <>
          {s.nextClass && (
            <StudentNextClassCard
              liveClass={s.nextClass}
              nowMs={s.nowMs}
              onChanged={s.reload}
            />
          )}

          <StudentAgendaCard
            tab={s.tab}
            onTabChange={s.setTab}
            upcoming={s.upcoming7Days}
            past={s.pastClasses}
            onChanged={s.reload}
          />
        </>
      )}
    </StudentPageContainer>
  )
}
