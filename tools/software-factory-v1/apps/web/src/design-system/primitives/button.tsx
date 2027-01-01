import type { ButtonHTMLAttributes, ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export type ButtonVariant = 'secondary' | 'primary' | 'ghost' | 'danger'

/** @riviere-role ui-design-system-primitive */
export type ButtonSize = 'sm' | 'md'

/** @riviere-role ui-design-system-primitive */
export interface ButtonProps extends Readonly<
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'>
> {
  readonly variant?: ButtonVariant | undefined
  readonly size?: ButtonSize | undefined
  readonly children: ReactNode
}

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
  secondary:
    'border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]',
  primary:
    'border-[var(--cad-navy)] bg-[var(--cad-navy)] text-white hover:border-[var(--cad-blue)] hover:bg-[var(--cad-blue)]',
  ghost:
    'border-transparent bg-transparent text-[var(--cad-ink-2)] hover:bg-[var(--cad-glass)] hover:text-[var(--cad-ink)]',
  danger: 'border-[var(--cad-crimson)] bg-[var(--cad-crimson)] text-white hover:opacity-90',
}

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
  sm: 'h-[26px] px-2.5 text-[11px]',
  md: 'h-[30px] px-3 text-[12px]',
}

function buttonClasses(variant: ButtonVariant, size: ButtonSize): string {
  return `inline-flex items-center gap-1.5 rounded-cad border font-semibold whitespace-nowrap ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]}`
}

/** @riviere-role ui-design-system-primitive */
export function Button(props: Readonly<ButtonProps>): ReactElement {
  const { variant = 'secondary', size = 'md', type = 'button', children, disabled, ...rest } = props
  const disabledClasses = disabled === true ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
  return (
    <button
      type={type}
      disabled={disabled}
      className={`${buttonClasses(variant, size)} ${disabledClasses}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/** @riviere-role ui-design-system-primitive */
export interface ButtonLinkProps {
  readonly href: string
  readonly variant?: ButtonVariant | undefined
  readonly children: ReactNode
}

/**
 * A link to another site that looks like a button, because it is the next thing to do.
 * @riviere-role ui-design-system-primitive
 */
export function ButtonLink({
  href,
  variant = 'secondary',
  children,
}: Readonly<ButtonLinkProps>): ReactElement {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`${buttonClasses(variant, 'md')} no-underline`}
    >
      {children}
    </a>
  )
}
