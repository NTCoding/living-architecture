import { ArrowUpRight } from 'lucide-react'
import type { ReactElement } from 'react'
import type { MockupThread } from './mockup-thread-card'

/** @riviere-role ui-component */
export function UnreadReplyBadge({
  unread,
}: Readonly<{ readonly unread: number }>): ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5 text-[10.5px] text-[var(--cad-ink-2)]">
      <span className="inline-block h-[6px] w-[6px] rounded-full bg-[var(--cad-blue)]" />
      {`${String(unread)} new`}
    </span>
  )
}

/** @riviere-role ui-component */
export function ThreadReplyMeta({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  return (
    <span className="font-mono text-[10px] text-[var(--cad-ink-3)]">
      {`${String(thread.messages)} messages · replied ${thread.lastReply}`}
    </span>
  )
}

/** @riviere-role ui-component */
export function ThreadCounts({
  threads,
}: Readonly<{ readonly threads: readonly MockupThread[] }>): ReactElement {
  const openCount = threads.filter((thread) => thread.status === 'open').length
  const unreadCount = threads.reduce((total, thread) => total + thread.unread, 0)
  return (
    <span className="flex items-center gap-3 font-mono text-[10px] tracking-wider text-[var(--cad-ink-2)] uppercase">
      <span>Comments</span>
      <span className="text-[var(--cad-ink-3)]">{`${String(openCount)} open`}</span>
      {unreadCount === 0 ? null : <UnreadReplyBadge unread={unreadCount} />}
    </span>
  )
}

/** @riviere-role ui-component */
export function OpenThreadControl({
  thread,
  onOpenThread,
}: Readonly<{
  readonly thread: MockupThread
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <button
      type="button"
      aria-label={`Open comment ${thread.id}`}
      onClick={() => {
        onOpenThread(thread.id)
      }}
      className="-m-1 flex cursor-pointer items-center gap-1 border-0 bg-transparent p-1 font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-2)] uppercase hover:text-[var(--cad-ink)]"
    >
      Open
      <ArrowUpRight size={12} aria-hidden="true" />
    </button>
  )
}

/** @riviere-role ui-component */
export function ThreadFoot({
  thread,
  onOpenThread,
}: Readonly<{
  readonly thread: MockupThread
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="mt-2 flex items-center justify-between gap-3">
      {thread.unread > 0 ? (
        <UnreadReplyBadge unread={thread.unread} />
      ) : (
        <ThreadReplyMeta thread={thread} />
      )}
      <OpenThreadControl thread={thread} onOpenThread={onOpenThread} />
    </div>
  )
}

/** @riviere-role ui-component */
export function ThreadStatusLabel({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  return (
    <span className="shrink-0 font-mono text-[9.5px] tracking-wider text-[var(--cad-ink-3)] uppercase">
      {thread.status}
    </span>
  )
}
