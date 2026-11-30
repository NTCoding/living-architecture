import type { ReactElement, ReactNode } from 'react'
import { Button, StatusSignal } from '../../design-system/primitives'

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
    <section className="mb-6 last:mb-0">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-[var(--cad-line-soft)] pb-1">
        <h3 className="m-0 font-head text-[14px] font-semibold text-[var(--cad-ink)]">{title}</h3>
        {approval}
      </div>
      <div className="text-[12.5px] leading-relaxed text-[var(--cad-ink)]">{children}</div>
    </section>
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
    return <StatusSignal label={`APPROVED · ${approvedBy ?? 'YOU'}`} tone="teal" />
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
export function AgentDiagramBlock({
  caption,
}: Readonly<{ readonly caption: string }>): ReactElement {
  return (
    <figure className="my-4 rounded-cad border border-[var(--cad-line)] bg-white p-3">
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
export function AnswerBox({
  answer,
  placeholder,
}: Readonly<{ readonly answer: string | undefined; readonly placeholder: string }>): ReactElement {
  const length = answer?.length ?? 0
  const lines = Math.max(3, Math.ceil(length / 70) + 1)

  return (
    <div
      className={`rounded-cad border px-3 py-2.5 text-[12.5px] leading-relaxed ${
        answer === undefined
          ? 'border-[var(--cad-line)] bg-white text-[var(--cad-ink-3)]'
          : 'border-[var(--cad-line)] bg-white text-[var(--cad-ink)]'
      }`}
      style={{ minHeight: `${String(lines * 20 + 16)}px` }}
    >
      {answer ?? placeholder}
    </div>
  )
}
