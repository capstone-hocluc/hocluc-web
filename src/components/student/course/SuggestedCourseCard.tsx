import { ArrowRight, BookOpen, ShoppingCart, Sparkles } from '../../console/icons'
import Button from '../../ui/Button'
import StatusBadge from '../../ui/StatusBadge'
import { formatCoursePrice, formatDate, formatExamLabel } from '../../../lib/courseFormat'
import type { Course } from '../../../services/courseService'
import { goalFitChip, levelFitChip } from '../learning-profile/goal-route/goal-route-format'
import styles from './SuggestedCourses.module.css'

interface SuggestedCourseCardProps {
  course: Course
  compact: boolean
  onOpen: (course: Course) => void
  /** Puts a course not bought yet in the cart; without it the card only opens the course. */
  cart?: { adding: string | null; onAdd: (course: Course) => void }
}

export default function SuggestedCourseCard({ course, compact, onOpen, cart }: SuggestedCourseCardProps) {
  const goalChip = goalFitChip(course.goalFit)
  const levelChip = levelFitChip(course.levelFit)
  const reasons = (course.fitReasons ?? []).filter(Boolean)

  return (
    <article className={styles.card}>
    <button type="button" className={styles.open} onClick={() => onOpen(course)}>
      <div className={styles.cover}>
        {course.imageUrl ? <img src={course.imageUrl} alt="" loading="lazy" /> : <BookOpen size={48} />}
        {course.recommended && <span className={styles.recommended}><Sparkles size={13} />Phù hợp nhất</span>}
      </div>
      <div className={styles.body}>
        <div className={styles.tags}>
          <span>{course.trackName || formatExamLabel(course.targetExam) || 'Khóa học'}</span>
          {course.purchased && <span>Đã đăng ký</span>}
          {course.matchedWeakSkillCount != null && course.matchedWeakSkillCount > 0 && (
            <span className={styles.weakTag}>
              Khớp {course.matchedWeakSkillCount}/{course.totalWeakSkillCount ?? course.matchedWeakSkillCount} kỹ năng yếu
            </span>
          )}
          {!compact && course.matchedWeakSkillNames?.slice(0, 2).map((name) => (
            <span key={name}>{name}</span>
          ))}
          {!compact && course.matchedWeakSkillNames && course.matchedWeakSkillNames.length > 2 && (
            <span>+{course.matchedWeakSkillNames.length - 2}</span>
          )}
        </div>
        {(goalChip || levelChip) && (
          <div className={styles.fitChips}>
            {goalChip && <StatusBadge tone={goalChip.tone} size="sm">{goalChip.label}</StatusBadge>}
            {levelChip && <StatusBadge tone={levelChip.tone} size="sm">{levelChip.label}</StatusBadge>}
          </div>
        )}
        <h3>{course.title}</h3>
        {reasons.length > 0 ? (
          <ul className={styles.fitReasons}>
            {reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
        ) : course.recommendationReason ? (
          <p className={styles.recommendation}>{course.recommendationReason}</p>
        ) : (
          <p className={styles.description}>{course.description || 'Khám phá nội dung và lộ trình học của khóa học.'}</p>
        )}
        {course.startDate && <p className={styles.date}>Khai giảng: {formatDate(course.startDate)}</p>}
        <div className={styles.footer}>
          <strong>{formatCoursePrice(course.price)}</strong>
          <span>{course.purchased ? 'Vào học' : 'Xem khóa học'}<ArrowRight size={16} /></span>
        </div>
      </div>
    </button>
    {cart && !course.purchased && (
      <div className={styles.cartBar}>
        <Button size="sm" shape="pill" appearance="outline" className="w-full" disabled={cart.adding !== null} onClick={() => cart.onAdd(course)}>
          <ShoppingCart size={15} />{cart.adding === course.id ? 'Đang thêm…' : 'Thêm vào giỏ'}
        </Button>
      </div>
    )}
    </article>
  )
}
