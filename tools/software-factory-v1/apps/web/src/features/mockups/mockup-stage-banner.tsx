import type { ReactElement } from 'react'

/** @riviere-role ui-component */
export function StageBanner({
  theAgent,
  you,
  then,
}: Readonly<{
  readonly theAgent: string
  readonly you: string
  readonly then: string
}>): ReactElement {
  return (
    <div className="grid grid-cols-3 gap-2 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] p-2">
      <div className="rounded-cad bg-[var(--cad-blue)]/6 px-2 py-1.5">
        <div className="font-mono text-[9px] tracking-wider text-[var(--cad-blue)] uppercase">
          The agent did this
        </div>
        <div className="mt-0.5 text-[11.5px] text-[var(--cad-ink)]">{theAgent}</div>
      </div>
      <div className="rounded-cad bg-[var(--cad-amber)]/8 px-2 py-1.5">
        <div className="font-mono text-[9px] tracking-wider text-[var(--cad-amber)] uppercase">
          You do this
        </div>
        <div className="mt-0.5 text-[11.5px] text-[var(--cad-ink)]">{you}</div>
      </div>
      <div className="rounded-cad bg-[var(--cad-paper)] px-2 py-1.5">
        <div className="font-mono text-[9px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Then this happens
        </div>
        <div className="mt-0.5 text-[11.5px] text-[var(--cad-ink-2)]">{then}</div>
      </div>
    </div>
  )
}
