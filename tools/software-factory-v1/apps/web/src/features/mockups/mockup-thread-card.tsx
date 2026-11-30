import { ArrowUpRight } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, Modal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface ThreadOption {
  readonly label: string
  readonly detail: string
}

/** @riviere-role ui-component */
export interface MockupThread {
  readonly id: string
  readonly quote: string
  readonly status: 'open' | 'resolved'
  readonly you: string
  readonly agent: string
  readonly options?: readonly ThreadOption[]
  readonly messages: number
  readonly lastReply: string
  readonly unread: number
}

/** @riviere-role ui-component */
export function ThreadSummary({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  const hasUnread = thread.unread > 0
  return (
    <article
      className={`rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2.5 ${
        thread.status === 'resolved' ? 'opacity-70' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 text-[13px] leading-relaxed text-[var(--cad-ink)]">{thread.you}</p>
        <span className="shrink-0 font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
          {thread.status}
        </span>
      </div>
      <p className="m-0 mt-1.5 font-mono text-[10.5px] leading-snug text-[var(--cad-ink-3)]">
        {`“${thread.quote}”`}
      </p>
      <div className="mt-2 flex items-center justify-between gap-3 border-t border-[var(--cad-line-soft)] pt-1.5">
        {hasUnread ? (
          <span className="flex items-center gap-1.5 text-[10.5px] text-[var(--cad-ink-2)]">
            <span className="inline-block h-[6px] w-[6px] rounded-full bg-[var(--cad-blue)]" />
            {`${String(thread.unread)} new`}
          </span>
        ) : (
          <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
            {`${String(thread.messages)} messages · replied ${thread.lastReply}`}
          </span>
        )}
        <button
          type="button"
          aria-label="Open this comment"
          className="-m-1 cursor-pointer border-0 bg-transparent p-1 text-[var(--cad-ink-2)] hover:text-[var(--cad-ink)]"
        >
          <ArrowUpRight size={13} aria-hidden="true" />
        </button>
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
      title={`“${thread.quote}”`}
      description="The comment opens full size so you can read it and answer it properly."
    >
      <div className="space-y-2">
        <div className="rounded-cad border border-[var(--cad-line)] bg-white p-2.5">
          <div className="mb-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            You
          </div>
          <p className="m-0 text-[14px] leading-normal text-[var(--cad-ink)]">{thread.you}</p>
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)]/70 p-2.5">
          <div className="mb-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            Agent
          </div>
          <p className="m-0 text-[14px] leading-normal text-[var(--cad-ink)]">{thread.agent}</p>
          {thread.options === undefined ? null : (
            <ul className="m-0 mt-2 list-none space-y-1 p-0">
              {thread.options.map((option) => (
                <li
                  key={option.label}
                  className="rounded-cad border border-[var(--cad-line)] bg-white px-2 py-1.5"
                >
                  <div className="text-[13px] font-medium text-[var(--cad-ink)]">{option.label}</div>
                  <div className="text-[12px] text-[var(--cad-ink-2)]">{option.detail}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-cad border border-[var(--cad-line)] bg-white px-2.5 py-3 text-[12.5px] text-[var(--cad-ink-2)]">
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
  const unreadCount = threads.reduce((total, thread) => total + thread.unread, 0)
  return (
    <aside aria-label="Comments on this page" className="w-[380px] shrink-0 space-y-2">
      <div className="flex items-center justify-between gap-3 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-3 py-2">
        <div className="flex items-center gap-3 font-mono text-[10.5px] tracking-wider uppercase">
          <span className="text-[var(--cad-ink-2)]">Comments</span>
          <span className="text-[var(--cad-ink-3)]">{`${String(openCount)} open`}</span>
          {unreadCount === 0 ? null : (
            <span className="flex items-center gap-1.5 text-[var(--cad-ink-2)]">
              <span className="inline-block h-[6px] w-[6px] rounded-full bg-[var(--cad-blue)]" />
              {`${String(unreadCount)} new`}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label="Collapse the comments"
          className="cursor-pointer border-0 bg-transparent p-0 text-[11px] text-[var(--cad-ink-2)]"
        >
          ›
        </button>
      </div>
      {threads.map((thread) => (
        <ThreadSummary key={thread.id} thread={thread} />
      ))}
    </aside>
  )
}
