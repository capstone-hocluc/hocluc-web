import { Skeleton } from '../../tailgrids/core/skeleton'
import {
  TableBody,
  TableCell,
  TableHeader,
  TableHead,
  TableRoot,
  TableRow,
} from '../../tailgrids/core/table'

interface Props {
  variant: 'manager' | 'teacher' | 'slots'
  showPicker?: boolean
  readOnly?: boolean
}

export default function LiveGridSkeleton({ variant, showPicker, readOnly }: Props) {
  const table = variant === 'slots'
  const teacher = variant === 'teacher'
  const columns = Array.from({ length: table ? (readOnly ? 3 : 4) : 8 }, (_, index) => index)
  return (
    <div role="status" aria-label="Đang tải" className="space-y-4">
      {showPicker && (
        <div className="flex max-w-full gap-2">
          <Skeleton className="h-10 w-64 rounded-lg" />
          <Skeleton className="size-10 shrink-0 rounded-lg" />
        </div>
      )}
      {!table && (
        <>
          <div className={teacher ? 'flex w-fit max-w-full gap-2 rounded-lg bg-background-gray-secondary p-1' : 'mx-4 mt-4 flex w-fit max-w-full gap-2 rounded-lg bg-background-gray-secondary p-1'}>
            <Skeleton className="h-8 w-36 rounded-md" />
            <Skeleton className="h-8 w-36 rounded-md" />
          </div>
          {teacher ? <Skeleton className="h-5 w-28 rounded-md" /> : (
            <div className="flex items-center justify-between gap-3 border-b border-card-border px-4 py-3">
              <Skeleton className="h-5 w-32 rounded-md" />
              <Skeleton className="h-7 w-24 rounded-lg" />
            </div>
          )}
        </>
      )}
      <div className={teacher ? 'overflow-hidden rounded-xl border border-card-border bg-card-background' : undefined}>
        <TableRoot
          fullBleed
          aria-hidden="true"
          className={table ? 'w-full min-w-[34rem] table-fixed' : 'w-full min-w-[56rem] table-fixed'}
        >
          <TableHeader className="bg-background-gray-secondary [&_th]:border-card-border">
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column} className={!table && column === 0 ? 'w-20 px-3' : 'px-3'}>
                  <Skeleton className="h-4 w-3/4 rounded-md" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {[0, 1, 2].map((row) => (
              <TableRow key={row} className="[&>td]:border-card-border">
                {columns.map((column) => (
                  <TableCell key={column} className="px-3 py-3">
                    <Skeleton
                      className={table ? 'h-7 w-3/4 rounded-md' : 'h-12 w-full rounded-md'}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </TableRoot>
      </div>
    </div>
  )
}
