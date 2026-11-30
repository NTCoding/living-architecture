import type { ReactElement } from 'react'
import { Button, StatusSignal } from '../../design-system/primitives'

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
export function ThreadCard({
  thread,
  expanded,
}: Readonly<{ readonly thread: MockupThread; readonly expanded: boolean }>): ReactElement {
  return (
    <article
      className={`rounded-cad border bg-[var(--cad-glass-hi)] p-2.5 ${
        expanded ? 'border-[var(--cad-blue)]' : 'border-[var(--cad-line)]'
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[10px] font-semibold text-[var(--cad-blue)]">
          {thread.id} · {thread.anchor}
        </span>
        <StatusSignal
          label={thread.status === 'open' ? 'OPEN' : 'RESOLVED'}
          tone={thread.status === 'open' ? 'amber' : 'teal'}
        />
      </div>

      <p className="m-0 mb-1.5 text-[11.5px] text-[var(--cad-ink)]">
        <b>You:</b> {thread.you}
      </p>
      <p className="m-0 text-[11.5px] text-[var(--cad-ink-2)]">
        <b>Agent:</b> {thread.agent}
      </p>

      {thread.options === undefined ? null : (
        <ul className="m-0 mt-2 list-none space-y-1 p-0">
          {thread.options.map((option) => (
            <li
              key={option.label}
              className="rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1.5"
            >
              <div className="text-[11.5px] font-medium text-[var(--cad-ink)]">{option.label}</div>
              <div className="text-[10.5px] text-[var(--cad-ink-2)]">{option.detail}</div>
            </li>
          ))}
        </ul>
      )}

      {expanded ? (
        <>
          <div className="mt-2 rounded-cad border border-[var(--cad-line)] bg-white px-2 py-2 text-[11px] text-[var(--cad-ink-3)]">
            Reply, or paste more than a paragraph. The box grows.
          </div>
          <div className="mt-1.5 flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm">
              Resolve
            </Button>
            <Button variant="primary" size="sm">
              Reply
            </Button>
          </div>
        </>
      ) : null}
    </article>
  )
}

/** @riviere-role ui-component */
export function ThreadMargin({
  threads,
  expandedId,
}: Readonly<{
  readonly threads: readonly MockupThread[]
  readonly expandedId?: string | undefined
}>): ReactElement {
  const openCount = threads.filter((thread) => thread.status === 'open').length
  return (
    <aside aria-label="Comments on this page" className="w-[260px] shrink-0 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          Comments on this page
        </span>
        <span className="font-mono text-[9.5px] text-[var(--cad-ink-3)]">
          {`${String(openCount)} OPEN`}
        </span>
      </div>
      {threads.map((thread) => (
        <ThreadCard key={thread.id} thread={thread} expanded={thread.id === expandedId} />
      ))}
    </aside>
  )
}
