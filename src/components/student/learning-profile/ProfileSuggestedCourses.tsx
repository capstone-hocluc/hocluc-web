import SuggestedCourses from '../course/SuggestedCourses'
import { useCurrentUser } from '../../../hooks/useCurrentUser'
import { studentRoutes } from '../../../lib/studentRoutes'
import { useAddToCart } from './placement-plan/useAddToCart'

/** "Khóa học đề xuất" under the suggested route: courses for the learner's exam goal, each one cart click away. */
export default function ProfileSuggestedCourses({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { profile } = useCurrentUser()
  const cart = useAddToCart(onNavigate)
  if (!profile?.studentProfile?.targetExam) return null
  return (
    <section className="min-w-0 space-y-3" aria-labelledby="profile-suggested-heading">
      <h3 id="profile-suggested-heading" className="text-base font-bold text-text-heading">Khóa học đề xuất</h3>
      <SuggestedCourses
        embedded
        compact
        cart={{ adding: cart.adding, onAdd: (course) => void cart.add(course.id) }}
        onOpen={(course) => onNavigate(course.purchased
          ? studentRoutes.courseStudy(course.id)
          : `/courses/${encodeURIComponent(course.id)}`)}
      />
    </section>
  )
}
