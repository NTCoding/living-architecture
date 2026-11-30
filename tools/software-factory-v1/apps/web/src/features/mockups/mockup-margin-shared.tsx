import { ArrowUpRight } from 'lucide-react'
import type { ReactElement } from 'react'
import type { MockupThread } from './mockup-thread-card'

/** @riviere-role ui-component */
export type ThreadMessageFace = 'sans' | 'head' | 'mono'

const MESSAGE_FACE_CLASSES: Readonly<Record<ThreadMessageFace, string>> = {
  sans: 'font-sans text-[14px] leading-normal',
  head: 'font-head text-[14px] leading-normal',
  mono: 'font-mono text-[13.5px] leading-normal',
}

/** @riviere-role ui-component */
export function ThreadMessage({
  thread,
  face,
}: Readonly<{ readonly thread: MockupThread; readonly face: ThreadMessageFace }>): ReactElement {
  return (
    <p className={`m-0 mt-2 text-[var(--cad-ink)] ${MESSAGE_FACE_CLASSES[face]}`}>{thread.you}</p>
  )
}

/** @riviere-role ui-component */
export function ThreadPassageQuote({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  return (
    <blockquote className="m-0 mt-2.5 border-l-2 border-[var(--cad-ink-2)] pl-2.5 font-mono text-[12.5px] leading-normal text-[var(--cad-ink)]">
      {`“${thread.quote}”`}
    </blockquote>
  )
}

/** @riviere-role ui-component */
export function UnreadReplyBadge({
  unread,
}: Readonly<{ readonly unread: number }>): ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink)] uppercase">
      <span className="inline-block h-[6px] w-[6px] rounded-cad bg-[var(--cad-blue-ink)]" />
      {`${String(unread)} new`}
    </span>
  )
}

/** @riviere-role ui-component */
export function ThreadReplyMeta({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  return (
    <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
      {`${String(thread.messages)} messages · replied ${thread.lastReply.toLowerCase()}`}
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
    <span className="flex items-center gap-3 font-mono text-[10.5px] tracking-wider uppercase">
      <span className="font-semibold text-[var(--cad-ink)]">Comments</span>
      <span className="text-[var(--cad-ink-2)]">{`${String(openCount)} open`}</span>
      {unreadCount === 0 ? null : <UnreadReplyBadge unread={unreadCount} />}
    </span>
  )
}

/** @riviere-role ui-component */
export function ThreadIdLabel({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  return (
    <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
      {`${thread.id} · you`}
    </span>
  )
}

/** @riviere-role ui-component */
export function ThreadStatusLabel({
  thread,
}: Readonly<{ readonly thread: MockupThread }>): ReactElement {
  return (
    <span className="shrink-0 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
      {thread.status}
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
      className="-m-1 flex cursor-pointer items-center gap-1 border-0 bg-transparent p-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase hover:text-[var(--cad-ink)]"
    >
      Open
      <ArrowUpRight size={13} aria-hidden="true" />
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
    <div className="mt-2.5 flex items-center justify-between gap-3">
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
export function ThreadBody({
  thread,
  face,
  onOpenThread,
}: Readonly<{
  readonly thread: MockupThread
  readonly face: ThreadMessageFace
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <>
      <ThreadMessage thread={thread} face={face} />
      <ThreadPassageQuote thread={thread} />
      <ThreadFoot thread={thread} onOpenThread={onOpenThread} />
    </>
  )
}
