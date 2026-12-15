import { Skeleton } from '../tailgrids/core/skeleton'
import styles from './user-detail-layout.module.css'

export default function UserDetailSkeleton() {
  return (
    <div role="status" aria-label="Đang tải hồ sơ học viên" className={styles.layout}>
      <div aria-hidden="true" className={`${styles.sidebar} flex flex-col items-center gap-4`}>
        <Skeleton className="size-28 rounded-full" />
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-6 w-28" />
        <div className="w-full space-y-4 border-t border-card-border pt-4">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-24" />
        </div>
      </div>
      <div aria-hidden="true" className="min-w-0">
        <div className="flex flex-wrap gap-3 border-b border-card-border pb-3">
          {[72, 56, 136, 56, 68].map((width, index) => (
            <Skeleton key={index} className="h-7" style={{ width }} />
          ))}
        </div>
        <div className="grid min-h-72 content-start gap-x-8 gap-y-5 pt-4 sm:grid-cols-2">
          {[80, 108, 132, 96].map((width) => (
            <div key={width} className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5" style={{ width }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
