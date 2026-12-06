import type { ReactElement, ReactNode } from 'react'

function resolveLeaderStroke(active: boolean, resolved: boolean): string {
  if (active) {
    return 'var(--cad-blue)'
  }
  return resolved ? 'var(--cad-ink-3)' : 'var(--cad-ink-2)'
}

function resolveReticleBorder(active: boolean, resolved: boolean): string {
  if (active) {
    return 'border-[var(--cad-blue)]'
  }
  return resolved ? 'border-[var(--cad-ink-3)]' : 'border-[var(--cad-ink-2)]'
}

function resolveHaloClass(active: boolean, resolved: boolean): string {
  if (active) {
    return 'cad-callout-halo cad-callout-halo-active'
  }
  return resolved ? 'cad-callout-halo cad-callout-halo-recessed' : 'cad-callout-halo'
}

function DraftingElbowLeader({
  active,
  resolved,
}: Readonly<{ readonly active: boolean; readonly resolved: boolean }>): ReactElement {
  const strokeToken = resolveLeaderStroke(active, resolved)
  return (
    <svg
      width="28"
      height="22"
      viewBox="0 0 28 22"
      fill="none"
      aria-hidden="true"
      className="mt-[6px] shrink-0"
    >
      <circle
        cx="4.5"
        cy="5"
        r="2.75"
        stroke={strokeToken}
        strokeWidth="1.25"
        fill="var(--cad-paper-card)"
      />
      <polyline
        points="7.25,5 13,5 18,12 28,12"
        stroke={strokeToken}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CornerReticles({
  active,
  resolved,
}: Readonly<{ readonly active: boolean; readonly resolved: boolean }>): ReactElement {
  const colorClass = resolveReticleBorder(active, resolved)
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 left-1 h-1.5 w-1.5 border-t border-l ${colorClass}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-1 bottom-1 h-1.5 w-1.5 border-r border-b ${colorClass}`}
      />
    </>
  )
}

/** @riviere-role ui-component */
export interface CalloutPlateFrameProps {
  readonly surface: 'thread' | 'draft'
  readonly testId: string
  readonly active: boolean
  readonly resolved: boolean
  readonly plateElementRef?: ((element: HTMLElement | null) => void) | undefined
  readonly children: ReactNode
}

/* The plate sits in a 28px drafting gutter that the comment margin reserves on its left edge, so
   the leader never has to hang outside the column and never covers a word of the document. */
/** @riviere-role ui-component */
export function CalloutPlateFrame({
  surface,
  testId,
  active,
  resolved,
  plateElementRef,
  children,
}: Readonly<CalloutPlateFrameProps>): ReactElement {
  return (
    <div ref={plateElementRef} className="flex items-start">
      <DraftingElbowLeader active={active} resolved={resolved} />
      <article
        data-testid={testId}
        data-comment-surface={`callout-plate-${surface}`}
        data-comment-active={active ? 'true' : 'false'}
        className={`cad-callout-arrive ${resolveHaloClass(active, resolved)} min-w-0 flex-1`}
      >
        <CornerReticles active={active} resolved={resolved} />
        <div className="cad-callout-core overflow-hidden">{children}</div>
      </article>
    </div>
  )
}
