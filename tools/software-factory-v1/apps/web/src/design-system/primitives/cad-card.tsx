import type { ReactElement, ReactNode } from 'react'
import type { SignalTone } from '../tokens/living-cad-tokens'
import { InlineCode } from './inline-code'
import { StatusSignal } from './status-signal'

/** @riviere-role ui-design-system-primitive */
export interface CadCardProps {
  /** The number of the thing, or where it belongs. */
  readonly code: string
  readonly title: string
  readonly statusLabel?: string | undefined
  readonly statusTone?: SignalTone | undefined
  readonly summary?: string | undefined
  readonly footerLeft?: ReactNode | undefined
  readonly footerRight?: ReactNode | undefined
  readonly onClick: () => void
  readonly children?: ReactNode | undefined
}

const LONGEST_SUMMARY = 110

/** The browser cuts a long text in the middle of a word, so it is cut between two words here. */
function shortened(text: string): string {
  if (text.length <= LONGEST_SUMMARY) {
    return text
  }
  const start = text.slice(0, LONGEST_SUMMARY)
  return `${start.slice(0, Math.max(start.lastIndexOf(' '), 1)).replace(/[,.;:]$/, '')}…`
}

/**
 * One thing on a board. The whole card opens it.
 * @riviere-role ui-design-system-primitive
 */
export function CadCard({
  code,
  title,
  statusLabel,
  statusTone,
  summary,
  footerLeft,
  footerRight,
  onClick,
  children,
}: Readonly<CadCardProps>): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cad-card cad-card-interactive block w-full px-3 py-3.5 text-left"
    >
      <span className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-small text-[var(--cad-ink-2)]">
        <span className="min-w-0">{code}</span>
        {statusLabel === undefined ? null : <StatusSignal tone={statusTone} label={statusLabel} />}
      </span>
      <span className="mt-1.5 block text-subheading font-semibold text-[var(--cad-ink)]">
        <InlineCode text={title} />
      </span>
      {summary === undefined ? null : (
        <span className="mt-1 block text-body text-[var(--cad-ink-2)]">{shortened(summary)}</span>
      )}
      {children === undefined ? null : <span className="mt-3 block">{children}</span>}
      {footerLeft === undefined && footerRight === undefined ? null : (
        <span className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-small text-[var(--cad-ink-2)]">
          <span>{footerLeft}</span>
          <span className="whitespace-nowrap">{footerRight}</span>
        </span>
      )}
    </button>
  )
}
