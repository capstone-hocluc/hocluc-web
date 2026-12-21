import Button from '../../console/button'
import { BookOpen, MoreHorizontal, PackageOpen, Pencil, Trash2 } from '../../console/icons'
import { RowActions } from '../../console/icon-action'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../tailgrids/core/dropdown'
import type { CourseAdmin } from '../../../services/courseAdminService'
import type { SaleAction } from './course-sale-actions'

export interface CourseRowHandlers {
  onContent: (course: CourseAdmin) => void
  onEdit: (course: CourseAdmin) => void
  onSale: (course: CourseAdmin, action: SaleAction) => void
  onDelete: (course: CourseAdmin) => void
}

const itemClass = 'cursor-pointer px-3 py-2'

// Row actions of the course list: "Bán khóa" for whoever may sell a course not on sale, beside a "more"
// menu for everything else.
export default function CourseRowActions({
  course,
  canSell,
  readOnly,
  busy,
  handlers,
}: {
  course: CourseAdmin
  canSell: boolean
  readOnly: boolean
  busy: boolean
  handlers: CourseRowHandlers
}) {
  const sellable = canSell && course.status !== 'PUBLISHED'
  const archivable = course.status === 'PUBLISHED' && (!readOnly || canSell)
  const deletable = !readOnly && course.status === 'DRAFT'
  const hasMenu = !readOnly || archivable
  return (
    <RowActions>
      {sellable && (
        <Button size="sm" disabled={busy} onClick={() => handlers.onSale(course, 'sell')}>
          Bán khóa
        </Button>
      )}
      {hasMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Thao tác khác với ${course.title}`}
            isDisabled={busy}
            className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-icon-tertiary hover:bg-background-gray-primary hover:text-icon-primary focus-visible:ring-4 focus-visible:ring-input-primary-focus-border/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MoreHorizontal size={18} />
          </DropdownMenuTrigger>
          <DropdownMenuContent placement="bottom end" className="min-w-48 p-1.5">
            {!readOnly && (
              <DropdownMenuItem className={itemClass} onAction={() => handlers.onContent(course)}>
                <BookOpen size={16} />
                Soạn nội dung
              </DropdownMenuItem>
            )}
            {!readOnly && (
              <DropdownMenuItem className={itemClass} onAction={() => handlers.onEdit(course)}>
                <Pencil size={16} />
                Sửa thông tin
              </DropdownMenuItem>
            )}
            {archivable && (
              <DropdownMenuItem
                className={itemClass}
                onAction={() => handlers.onSale(course, 'archive')}
              >
                <PackageOpen size={16} />
                Lưu trữ
              </DropdownMenuItem>
            )}
            {deletable && (
              <>
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuItem
                  className={`${itemClass} text-danger focus:text-danger`}
                  onAction={() => handlers.onDelete(course)}
                >
                  <Trash2 size={16} />
                  Xóa
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </RowActions>
  )
}
