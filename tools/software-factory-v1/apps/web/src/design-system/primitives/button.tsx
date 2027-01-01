import { ExternalLink } from 'lucide-react'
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
    'border-[var(--cad-line)] bg-white text-[var(--cad-ink)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]',
  primary:
    'border-[var(--cad-action)] bg-[var(--cad-action)] text-white hover:border-[var(--cad-action-hover)] hover:bg-[var(--cad-action-hover)]',
  ghost:
    'border-transparent bg-transparent text-[var(--cad-ink-2)] hover:bg-[var(--cad-neutral-tint)] hover:text-[var(--cad-ink)]',
  danger: 'border-[var(--cad-crimson-ink)] bg-[var(--cad-crimson-ink)] text-white hover:opacity-90',
}

const DISABLED_CLASSES =
  'cursor-not-allowed border-[var(--cad-line)] bg-[var(--cad-neutral-tint)] text-[var(--cad-ink-2)]'

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
  sm: 'h-8 px-3 text-small',
  md: 'h-9 px-4 text-body',
}

const BASE_CLASSES =
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-cad border font-medium whitespace-nowrap transition-colors duration-150'

/** @riviere-role ui-design-system-primitive */
export function Button(props: Readonly<ButtonProps>): ReactElement {
  const { variant = 'secondary', size = 'md', type = 'button', children, disabled, ...rest } = props
  const lookClasses =
    disabled === true ? DISABLED_CLASSES : `cursor-pointer ${VARIANT_CLASSES[variant]}`
  return (
    <button
      type={type}
      disabled={disabled}
      className={`${BASE_CLASSES} ${SIZE_CLASSES[size]} ${lookClasses}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/** @riviere-role ui-design-system-primitive */
export interface ButtonLinkProps {
  readonly href: string
  readonly variant?: Extract<ButtonVariant, 'primary' | 'secondary'> | undefined
  readonly children: ReactNode
}

const LINK_VARIANT_CLASSES = {
  primary:
    'border-[var(--cad-action)] bg-[var(--cad-action)] text-white hover:border-[var(--cad-action-hover)] hover:bg-[var(--cad-action-hover)]',
  secondary:
    'border-[var(--cad-line)] bg-white text-[var(--cad-ink)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]',
} as const

/**
 * A link to another site, such as GitHub, for an action that the person does there.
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
      className={`${BASE_CLASSES} ${SIZE_CLASSES.md} ${LINK_VARIANT_CLASSES[variant]}`}
    >
      {children}
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  )
}
