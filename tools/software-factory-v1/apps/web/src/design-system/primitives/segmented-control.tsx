import type { ReactElement } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface SegmentedControlOption<TValue extends string> {
  readonly value: TValue
  readonly label: string
}

/** @riviere-role ui-design-system-primitive */
export interface SegmentedControlProps<TValue extends string> {
  readonly ariaLabel: string
  readonly options: readonly SegmentedControlOption<TValue>[]
  readonly value: TValue
  readonly onValueChange: (value: TValue) => void
}

/** @riviere-role ui-design-system-primitive */
export function SegmentedControl<TValue extends string>({
  ariaLabel,
  options,
  value,
  onValueChange,
}: Readonly<SegmentedControlProps<TValue>>): ReactElement {
  return (
    <fieldset
      aria-label={ariaLabel}
      className="m-0 inline-flex h-9 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-neutral-tint)] p-[3px]"
    >
      {options.map((option) => {
        const isActive = option.value === value
        const buttonClasses = isActive
          ? 'bg-white font-semibold text-[var(--cad-ink)] shadow-xs'
          : 'bg-transparent font-medium text-[var(--cad-ink-2)] hover:text-[var(--cad-ink)]'
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => {
              onValueChange(option.value)
            }}
            className={`cursor-pointer rounded-[var(--cad-radius-inner)] px-3 text-body ${buttonClasses}`}
          >
            {option.label}
          </button>
        )
      })}
    </fieldset>
  )
}
