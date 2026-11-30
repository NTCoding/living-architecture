import type { ReactElement } from 'react'
import { Button, Modal, StatusSignal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface ThreadOption {
  readonly label: string
  readonly detail: string
}

/** @riviere-role ui-component */
export interface MockupThread {
  readonly id: string
  readonly anchor: string
  readonly status: 'open' | 'resolved'
  readonly you: string
  readonly agent: string
  readonly options?: readonly ThreadOption[]
}

/** @riviere-role ui-component */
export function ThreadSummary({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  return (
    <article
      className={`rounded-cad border bg-[var(--cad-glass-hi)] px-2.5 py-2 ${
        thread.status === 'open' ? 'border-[var(--cad-line)]' : 'border-[var(--cad-line)] opacity-70'
      }`}
    >
      <div className="mb-0.5 flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[9.5px] font-semibold text-[var(--cad-blue)]">
          {thread.id} · {thread.anchor}
        </span>
        <StatusSignal
          label={thread.status === 'open' ? 'OPEN' : 'DONE'}
          tone={thread.status === 'open' ? 'amber' : 'teal'}
        />
      </div>
      <p className="m-0 text-[11.5px] leading-relaxed text-[var(--cad-ink-2)]">{thread.you}</p>
      <div className="mt-1 flex items-center justify-between">
        <span className="font-mono text-[9.5px] text-[var(--cad-ink-3)]">
          {thread.options === undefined ? '2 MESSAGES' : '2 MESSAGES · 2 OPTIONS'}
        </span>
        <span className="font-mono text-[9.5px] font-semibold text-[var(--cad-blue)]">OPEN ↗</span>
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function ThreadModal({
  thread,
  open,
  onOpenChange,
}: Readonly<{
  readonly thread: MockupThread
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}>): ReactElement {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={`${thread.id} · ${thread.anchor}`}
      description="The comment opens full size so you can read it and answer it properly."
    >
      <div className="space-y-2">
        <div className="rounded-cad border border-[var(--cad-line)] bg-white p-2.5">
          <div className="mb-1 font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
            You
          </div>
          <p className="m-0 text-[12.5px] text-[var(--cad-ink)]">{thread.you}</p>
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 p-2.5">
          <div className="mb-1 font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
            Agent
          </div>
          <p className="m-0 text-[12.5px] text-[var(--cad-ink-2)]">{thread.agent}</p>
          {thread.options === undefined ? null : (
            <ul className="m-0 mt-2 list-none space-y-1 p-0">
              {thread.options.map((option) => (
                <li
                  key={option.label}
                  className="rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1.5"
                >
                  <div className="text-[12px] font-medium text-[var(--cad-ink)]">{option.label}</div>
                  <div className="text-[11px] text-[var(--cad-ink-2)]">{option.detail}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-white px-2.5 py-3 text-[12px] text-[var(--cad-ink-3)]">
          <div style={{ minHeight: '96px' }}>Reply. This box grows and you can paste into it.</div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm">
            Resolve
          </Button>
          <Button variant="primary" size="sm">
            Reply
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/** @riviere-role ui-component */
export function ThreadMargin({
  threads,
}: Readonly<{ readonly threads: readonly MockupThread[] }>): ReactElement {
  const openCount = threads.filter((thread) => thread.status === 'open').length
  return (
    <aside aria-label="Comments on this page" className="w-[300px] shrink-0 space-y-2">
      <div className="flex items-center justify-between rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2.5 py-1.5">
        <span className="font-mono text-[9.5px] font-semibold tracking-wider text-[var(--cad-ink-2)] uppercase">
          {`Comments · ${String(openCount)} open`}
        </span>
        <span className="grid h-[20px] w-[20px] place-items-center rounded-cad border border-[var(--cad-line)] text-[10px] text-[var(--cad-ink-2)]">
          ›
        </span>
      </div>
      {threads.map((thread) => (
        <ThreadSummary key={thread.id} thread={thread} />
      ))}
    </aside>
  )
}
