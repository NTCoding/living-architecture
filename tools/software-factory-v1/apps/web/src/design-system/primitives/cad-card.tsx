import type { ReactElement, ReactNode } from 'react'
import type { SignalTone } from '../tokens/living-cad-tokens'
import { StatusSignal } from './status-signal'

/** @riviere-role ui-design-system-primitive */
export interface CadCardProps {
  readonly code?: string | undefined
  readonly statusLabel?: string | undefined
  readonly statusTone?: SignalTone | undefined
  /** Draws a warning sign in front of the status. */
  readonly needsAttention?: boolean | undefined
  readonly title?: string | undefined
  readonly summary?: string | undefined
  readonly footerLeft?: ReactNode | undefined
  readonly footerRight?: ReactNode | undefined
  readonly onClick?: (() => void) | undefined
  readonly testId?: string | undefined
  readonly children?: ReactNode | undefined
}

function CardBody({
  code,
  statusLabel,
  statusTone,
  needsAttention,
  title,
  summary,
  footerLeft,
  footerRight,
  children,
}: Readonly<Omit<CadCardProps, 'onClick' | 'testId'>>): ReactElement {
  const hasHeader = code !== undefined || statusLabel !== undefined
  const hasFooter = footerLeft !== undefined || footerRight !== undefined
  return (
    <>
      {hasHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-[var(--cad-line-soft)] px-3 py-1.5 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
          <span className="whitespace-nowrap">{code}</span>
          {statusLabel === undefined ? null : (
            <StatusSignal tone={statusTone} label={statusLabel} needsAttention={needsAttention} />
          )}
        </div>
      ) : null}
      <div className="px-3 py-2.5">
        {title === undefined ? null : (
          <div className="mb-1 font-head text-[13.5px] font-bold text-[var(--cad-ink)]">
            {title}
          </div>
        )}
        {summary === undefined ? null : (
          <div className="mb-2.5 text-[12px] leading-[1.48] text-[var(--cad-ink)]">{summary}</div>
        )}
        {children}
        {hasFooter ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 border-t border-dashed border-[var(--cad-line)] pt-2 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
            <span className="whitespace-nowrap">{footerLeft}</span>
            <span className="whitespace-nowrap">{footerRight}</span>
          </div>
        ) : null}
      </div>
    </>
  )
}

/** @riviere-role ui-design-system-primitive */
export function CadCard({ onClick, testId, ...rest }: Readonly<CadCardProps>): ReactElement {
  if (onClick === undefined) {
    return (
      <article data-testid={testId} className="cad-card mb-2.5">
        <CardBody {...rest} />
      </article>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="cad-card cad-card-interactive mb-2.5 block w-full text-left"
    >
      <CardBody {...rest} />
    </button>
  )
}
