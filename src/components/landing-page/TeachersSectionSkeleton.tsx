export default function TeachersSectionSkeleton() {
  return (
    <div className="teacher-skeleton-row" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="teacher-skeleton-card">
          <div className="teacher-skeleton-art" />
          <div className="teacher-skeleton-lines">
            <span className="w-1/3" />
            <span className="w-2/3" />
            <span className="w-full" />
            <span className="w-5/6" />
          </div>
        </div>
      ))}
    </div>
  )
}
