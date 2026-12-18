import type { FormEvent, ReactNode } from 'react'
import { Form } from 'react-aria-components'
import {
  Dialog,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../tailgrids/core/dialog'
import { Backdrop, OverlayWrapper } from '../tailgrids/core/overlay'
import { cn } from '../../lib/cn'

interface ConsoleDialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  /** Max width in px; the dialog shrinks on narrow screens. */
  maxWidth?: number
  /**
   * Fixed height in px (capped to the viewport), for dialogs whose content changes, such as tabs,
   * so the dialog keeps its size and the body scrolls instead. Without it the dialog fits its content.
   */
  height?: number
  /** Block backdrop click / ESC while a request is running. */
  dismissable?: boolean
  /** Action buttons, rendered in the bordered footer. */
  footer?: ReactNode
  /** Makes the dialog a form: header, body and footer share one submit. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
  /**
   * The body holds side-by-side panes that pad and scroll on their own, stacked on narrow screens.
   * Give the dialog a `height` so the panes have one to fill.
   */
  split?: boolean
  children: ReactNode
}

// NextAdmin dialog (the "Update Password" pattern): bordered header, scrollable
// body, bordered footer with the actions.
function ConsoleDialog({
  open,
  onClose,
  title,
  description,
  maxWidth = 560,
  height,
  dismissable = true,
  footer,
  onSubmit,
  split = false,
  children,
}: ConsoleDialogProps) {
  const content = (
    <>
      <DialogHeader className="gap-1 border-b border-card-border py-4 pr-14 pl-5">
        <DialogTitle className="text-xl leading-7">{title}</DialogTitle>
        {description && <DialogDescription className="text-text-tertiary">{description}</DialogDescription>}
      </DialogHeader>
      <DialogBody
        className={cn(
          'min-h-0 flex-1',
          split ? 'flex flex-col py-0 sm:flex-row' : 'app-scroll overflow-y-auto px-5 py-4'
        )}
      >
        {children}
      </DialogBody>
      {footer && <DialogFooter className="border-t border-card-border px-5 py-4">{footer}</DialogFooter>}
    </>
  )

  const frame = cn('flex max-h-[calc(100dvh-2rem)] flex-col', height && 'h-full')

  return (
    <OverlayWrapper isOpen={open} onOpenChange={(next) => !next && onClose()}>
      <Backdrop isDismissable={dismissable} isKeyboardDismissDisabled={!dismissable}>
        <Dialog
          className="max-h-[calc(100dvh-2rem)] overflow-hidden p-0"
          style={{
            maxWidth: `min(${maxWidth}px, calc(100% - 2rem))`,
            height: height ? `min(${height}px, calc(100dvh - 2rem))` : undefined,
          }}
          showCloseButton={dismissable}
        >
          {onSubmit ? (
            <Form
              className={frame}
              onSubmit={(event) => {
                event.preventDefault()
                onSubmit(event)
              }}
            >
              {content}
            </Form>
          ) : (
            <div className={frame}>{content}</div>
          )}
        </Dialog>
      </Backdrop>
    </OverlayWrapper>
  )
}

export default ConsoleDialog
