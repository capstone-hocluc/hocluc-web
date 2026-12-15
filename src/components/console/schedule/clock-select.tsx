import { useCallback, useState } from 'react'
import { Button, ComboBox, Input, ListBox, ListBoxItem, Popover } from 'react-aria-components'
import { ChevronDown } from '../icons'
import { cn } from '../../../lib/cn'
import { isClock, QUARTER_HOUR_CLOCKS } from './clock-options'

interface Props {
  value: string
  onChange: (next: string) => void
  ariaLabel: string
  disabled?: boolean
  compact?: boolean
  className?: string
}

/** Guarantees strict 24h HH:mm display across all OS/browser locales. */
export default function ClockSelect({
  value,
  onChange,
  ariaLabel,
  disabled,
  compact,
  className,
}: Props) {
  const normalized = value ? value.slice(0, 5) : ''
  const [portalContainer, setPortalContainer] = useState<Element>()
  const captureInput = useCallback((input: HTMLInputElement | null) => {
    if (input) setPortalContainer(input.closest('dialog, [data-select-portal]') ?? undefined)
  }, [])
  const valid = isClock(value)
  const options =
    valid && normalized && !QUARTER_HOUR_CLOCKS.includes(normalized)
      ? [...QUARTER_HOUR_CLOCKS, normalized].sort()
      : QUARTER_HOUR_CLOCKS

  return (
    <ComboBox
      aria-label={ariaLabel}
      isDisabled={disabled}
      allowsCustomValue
      menuTrigger="manual"
      inputValue={value}
      onInputChange={onChange}
      selectedKey={valid ? value : null}
      onSelectionChange={(key) => { if (key != null) onChange(String(key)) }}
      defaultFilter={() => true}
      className={cn('group min-w-0 w-full', className)}
    >
      <div className={cn('flex min-w-0 items-center overflow-hidden rounded-lg border border-card-border bg-card-background text-sm tabular-nums focus-within:border-input-primary-focus-border/40 group-data-disabled:opacity-50', compact ? 'h-8' : 'h-9')}>
        <Input ref={captureInput} aria-label={ariaLabel} inputMode="text" placeholder="HH:mm" maxLength={5}
          pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
          aria-invalid={Boolean(value) && !valid}
          className="min-w-0 w-full bg-transparent py-1 pl-2 text-sm text-text-primary outline-none"
          onBlur={() => {
            const match = value.match(/^(\d{1,2}):([0-5]\d)$/)
            if (match && Number(match[1]) < 24) {
              const formatted = `${match[1].padStart(2, '0')}:${match[2]}`
              if (formatted !== value) onChange(formatted)
            }
          }}
        />
        <Button aria-label={`Chọn ${ariaLabel.toLocaleLowerCase('vi')}`} className="flex h-full w-7 shrink-0 cursor-pointer items-center justify-center text-text-tertiary outline-none focus-visible:bg-background-gray-secondary">
          <ChevronDown size={14} />
        </Button>
      </div>
      <Popover UNSTABLE_portalContainer={portalContainer} data-hocluc-select-menu=""
        className="z-[100] max-h-44! w-(--trigger-width) min-w-24 overflow-auto rounded-lg border border-card-border bg-card-background p-1 shadow-lg">
        <ListBox aria-label={ariaLabel} className="outline-none">
          {options.map((clock) => <ListBoxItem key={clock} id={clock} textValue={clock}
            className="cursor-pointer rounded px-2 py-1.5 text-sm text-text-primary tabular-nums outline-none data-focused:bg-background-gray-secondary data-selected:text-brand-500">{clock}</ListBoxItem>)}
        </ListBox>
      </Popover>
    </ComboBox>
  )
}
