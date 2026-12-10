import { Skeleton } from '../../tailgrids/core/skeleton'

/** Loading rows shaped like the library list. */
export default function VideoLibrarySkeleton() {
  return (
    <ul aria-label="Đang tải" role="status" className="flex list-none flex-col">
      {[0, 1, 2].map((row) => (
        <li
          key={row}
          className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-4 border-b border-card-border px-5 py-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto]"
        >
          <Skeleton className="aspect-video w-20 rounded-md sm:w-28" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3.5 w-2/3" />
          </div>
          <Skeleton className="hidden h-8 w-56 sm:block" />
        </li>
      ))}
    </ul>
  )
}
