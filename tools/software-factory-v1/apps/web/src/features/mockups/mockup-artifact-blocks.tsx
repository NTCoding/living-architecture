import type { ReactElement, ReactNode } from 'react'
import { Button, StatusSignal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface MockupOption {
  readonly label: string
  readonly detail: string
  readonly selected?: boolean
}

/** @riviere-role ui-component */
export function AgentQuestionBlock({
  question,
  why,
  options,
  ownAnswerPlaceholder,
  position,
}: Readonly<{
  readonly question: string
  readonly why: string
  readonly options: readonly MockupOption[]
  readonly ownAnswerPlaceholder: string
  readonly position?: string
}>): ReactElement {
  return (
    <div className="my-4 rounded-cad border-2 border-[var(--cad-blue)] bg-[var(--cad-glass-hi)] p-3">
      <div className="mb-2 flex items-center justify-between">
        <StatusSignal label="THE AGENT NEEDS ONE ANSWER" tone="cobalt" />
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">{position ?? ''}</span>
      </div>
      <p className="m-0 mb-1 text-[13px] font-semibold text-[var(--cad-ink)]">{question}</p>
      <p className="m-0 mb-3 text-[11.5px] text-[var(--cad-ink-2)]">{why}</p>

      <ul className="m-0 mb-3 list-none space-y-1.5 p-0">
        {options.map((option) => (
          <li key={option.label}>
            <div
              className={`flex items-start gap-2 rounded-cad border p-2 ${
                option.selected === true
                  ? 'border-[var(--cad-blue)] bg-[var(--cad-blue)]/8'
                  : 'border-[var(--cad-line)] bg-white'
              }`}
            >
              <span className="mt-[2px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border border-[var(--cad-blue)]">
                {option.selected === true ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--cad-blue)]" />
                ) : null}
              </span>
              <span className="min-w-0">
                <span className="block text-[12.5px] font-medium text-[var(--cad-ink)]">
                  {option.label}
                </span>
                <span className="block text-[11px] text-[var(--cad-ink-2)]">{option.detail}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-[180px] flex-1 rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1.5 text-[11.5px] text-[var(--cad-ink-3)]">
          {ownAnswerPlaceholder}
        </span>
        <Button variant="primary" size="sm">
          Answer
        </Button>
      </div>
    </div>
  )
}

/** @riviere-role ui-component */
export function AgentAnsweredBlock({
  question,
  answer,
  when,
}: Readonly<{
  readonly question: string
  readonly answer: string
  readonly when: string
}>): ReactElement {
  return (
    <div className="my-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 p-2.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-[var(--cad-ink-2)]">{question}</span>
        <span className="shrink-0 font-mono text-[10px] text-[var(--cad-ink-3)]">{when}</span>
      </div>
      <div className="flex items-start gap-2">
        <span className="mt-[2px] font-mono text-[10.5px] font-semibold text-[var(--cad-teal)]">
          ✓
        </span>
        <span className="text-[12.5px] text-[var(--cad-ink)]">{answer}</span>
      </div>
    </div>
  )
}

/** @riviere-role ui-component */
export function AgentProposalBlock({
  passage,
  reason,
}: Readonly<{
  readonly passage: string
  readonly reason: string
}>): ReactElement {
  return (
    <div className="my-3 rounded-cad border border-[var(--cad-amber)]/50 bg-[var(--cad-amber)]/6 p-3">
      <div className="mb-2 flex items-center justify-between">
        <StatusSignal label="AGENT PROPOSES THIS SENTENCE" tone="amber" />
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">EDIT · 2M AGO</span>
      </div>
      <p className="m-0 mb-2 border-l-2 border-[var(--cad-amber)] pl-2 text-[12.5px] text-[var(--cad-ink)] italic">
        {passage}
      </p>
      <p className="m-0 mb-2 text-[11.5px] text-[var(--cad-ink-2)]">{reason}</p>
      <div className="flex gap-2">
        <Button variant="primary" size="sm">
          Take it
        </Button>
        <Button variant="secondary" size="sm">
          Change it
        </Button>
        <Button variant="ghost" size="sm">
          Leave it out
        </Button>
      </div>
    </div>
  )
}

/** @riviere-role ui-component */
export function SectionApprovalRow({
  approved,
  approvedBy,
}: Readonly<{
  readonly approved: boolean
  readonly approvedBy?: string
}>): ReactElement {
  if (approved) {
    return (
      <StatusSignal label={`APPROVED · ${approvedBy ?? 'YOU'}`} tone="teal" />
    )
  }
  return (
    <div className="flex items-center gap-2">
      <StatusSignal label="NOT APPROVED" tone="amber" />
      <Button variant="secondary" size="sm">
        Approve section
      </Button>
    </div>
  )
}

/** @riviere-role ui-component */
export function MockupSection({
  title,
  approval,
  children,
}: Readonly<{
  readonly title: string
  readonly approval?: ReactNode
  readonly children: ReactNode
}>): ReactElement {
  return (
    <section className="mb-5">
      <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-[var(--cad-line-soft)] pb-1">
        <h3 className="m-0 font-head text-[14px] font-semibold text-[var(--cad-ink)]">{title}</h3>
        {approval}
      </div>
      <div className="text-[12.5px] leading-relaxed text-[var(--cad-ink)]">{children}</div>
    </section>
  )
}

/** @riviere-role ui-component */
export function AgentDiagramBlock({
  caption,
}: Readonly<{ readonly caption: string }>): ReactElement {
  return (
    <figure className="my-4 rounded-cad border border-[var(--cad-line)] bg-white p-3">
      <div className="mb-3 flex items-center justify-between">
        <StatusSignal label="AGENT DREW THIS" tone="cobalt" />
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">HTML IN THE DOCUMENT</span>
      </div>
      <div className="flex items-center gap-1">
        {['Web app', 'BFF', 'Planning packages', 'Git files'].map((node, index) => (
          <div key={node} className="flex min-w-0 flex-1 items-center gap-1">
            <span className="flex-1 rounded-cad border border-[var(--cad-navy-border)] bg-[var(--cad-paper)] px-2 py-2 text-center text-[11px] font-medium text-[var(--cad-ink)]">
              {node}
            </span>
            {index < 3 ? <span className="text-[var(--cad-ink-3)]">→</span> : null}
          </div>
        ))}
      </div>
      <figcaption className="mt-2 text-[11px] text-[var(--cad-ink-2)]">{caption}</figcaption>
    </figure>
  )
}

/** @riviere-role ui-component */
export function AgentChecklistBlock({
  checks,
}: Readonly<{ readonly checks: readonly { readonly label: string; readonly passed: boolean }[] }>): ReactElement {
  return (
    <div className="my-4 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 p-3">
      <div className="mb-2 flex items-center justify-between">
        <StatusSignal label="THE AGENT RAN THE APPROVAL CHECKS" tone="cobalt" />
        <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
          {checks.filter((check) => check.passed).length}/{checks.length} PASSED
        </span>
      </div>
      <ul className="m-0 list-none space-y-1 p-0">
        {checks.map((check) => (
          <li key={check.label} className="flex items-start gap-2 text-[12px]">
            <span
              className={`mt-[1px] font-mono text-[10.5px] font-semibold ${
                check.passed ? 'text-[var(--cad-teal)]' : 'text-[var(--cad-crimson)]'
              }`}
            >
              {check.passed ? '✓' : '✕'}
            </span>
            <span className={check.passed ? 'text-[var(--cad-ink-2)]' : 'text-[var(--cad-ink)]'}>
              {check.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
