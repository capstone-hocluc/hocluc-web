import { useRef, useState, type KeyboardEvent, type MutableRefObject, type ReactNode } from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { MenuContent } from './menu-ui'

/**
 * A row of menus that behaves as a menubar: arrow keys move between the menus (also while one is open), and hovering
 * another menu while one is open switches to it.
 */
export default function MenubarShell<T extends string>({ label, menus, renderMenu, focusMoved }: {
  label: string
  menus: readonly { id: T; label: string }[]
  renderMenu: (id: T) => ReactNode
  /** Set by a menu action that has sent focus somewhere (editor, dialog, file picker), so the closing menu leaves it there. */
  focusMoved: MutableRefObject<boolean>
}) {
  const [openMenu, setOpenMenuState] = useState<T | null>(null)
  // Read by the close handlers, which run after the state has already moved on.
  const openRef = useRef<T | null>(null)
  const [focusIndex, setFocusIndex] = useState(0)
  const triggers = useRef<Array<HTMLButtonElement | null>>([])

  function setOpenMenu(next: T | null) {
    openRef.current = next
    setOpenMenuState(next)
  }

  function wrap(index: number, delta: number) {
    return (index + delta + menus.length) % menus.length
  }

  function focusTrigger(index: number) {
    setFocusIndex(index)
    triggers.current[index]?.focus()
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      focusTrigger(wrap(index, event.key === 'ArrowRight' ? 1 : -1))
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      focusTrigger(event.key === 'Home' ? 0 : menus.length - 1)
    }
  }

  function onContentKeyDown(event: KeyboardEvent<HTMLDivElement>, index: number) {
    // Submenus handle their own Left/Right (open/close) and mark the event handled.
    if (event.defaultPrevented) return
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const next = wrap(index, event.key === 'ArrowRight' ? 1 : -1)
    setFocusIndex(next)
    setOpenMenu(menus[next].id)
  }

  return (
    <div
      role="menubar"
      aria-label={label}
      className="-ml-0.5 flex min-w-0 items-center overflow-x-auto [scrollbar-width:none]"
    >
      {menus.map((menu, index) => (
        <Menu.Root
          key={menu.id}
          modal={false}
          open={openMenu === menu.id}
          onOpenChange={(next) => {
            if (next) {
              setFocusIndex(index)
              setOpenMenu(menu.id)
            } else if (openRef.current === menu.id) {
              setOpenMenu(null)
            }
          }}
        >
          <Menu.Trigger
            ref={(node) => {
              triggers.current[index] = node
            }}
            role="menuitem"
            tabIndex={index === focusIndex ? 0 : -1}
            title={menu.label}
            onFocus={() => setFocusIndex(index)}
            onPointerEnter={() => {
              if (openRef.current && openRef.current !== menu.id) {
                setFocusIndex(index)
                setOpenMenu(menu.id)
              }
            }}
            onKeyDown={(event) => onTriggerKeyDown(event, index)}
            className="h-6 shrink-0 rounded-md px-2 text-[13px] leading-6 whitespace-nowrap text-text-secondary transition-colors outline-none hover:bg-background-gray-secondary hover:text-text-primary focus-visible:ring-2 focus-visible:ring-input-primary-focus-border focus-visible:ring-inset data-[state=open]:bg-badge-primary-background data-[state=open]:text-primary-text"
          >
            {menu.label}
          </Menu.Trigger>
          <MenuContent
            onKeyDown={(event) => onContentKeyDown(event, index)}
            onCloseAutoFocus={(event) => {
              // Keep focus where the action (or the next open menu) put it; Escape still returns
              // focus to the trigger.
              if (focusMoved.current || openRef.current !== null) event.preventDefault()
              focusMoved.current = false
            }}
          >
            {renderMenu(menu.id)}
          </MenuContent>
        </Menu.Root>
      ))}
    </div>
  )
}
