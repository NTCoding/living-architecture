import { ArrowUpRight } from 'lucide-react'
import type { ReactElement } from 'react'
import type { MockupThread } from './mockup-thread-card'

/** @riviere-role ui-component */
export interface CommentSlot {
  readonly ordinal: number
  readonly comment: MockupThread
}

/** @riviere-role ui-component */
export interface CommentSlots {
  readonly maintainer: CommentSlot
  readonly problem: CommentSlot
}

/** @riviere-role ui-component */
export function commentSlotOrder(slots: CommentSlots): readonly CommentSlot[] {
  return [slots.maintainer, slots.problem]
}

const STATUS_INK_CLASSES: Readonly<Record<MockupThread['status'], string>> = {
  open: 'text-[var(--cad-blue-ink)]',
  resolved: 'text-[var(--cad-teal-ink)]',
}

/** @riviere-role ui-component */
export function CommentMessage({ comment }: Readonly<{ comment: MockupThread }>): ReactElement {
  return (
    <span
      data-comment-message=""
      className="block text-[13px] leading-[1.45] text-[var(--cad-ink)]"
    >
      {comment.you}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentPassageQuote({
  comment,
}: Readonly<{ comment: MockupThread }>): ReactElement {
  return (
    <span className="block font-mono text-[11.5px] leading-snug text-[var(--cad-ink)]">
      {`“${comment.quote}”`}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentAuthorLabel({
  comment,
}: Readonly<{ comment: MockupThread }>): ReactElement {
  return (
    <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
      {`${comment.id} · you`}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentStatusWord({
  comment,
}: Readonly<{ comment: MockupThread }>): ReactElement {
  return (
    <span
      className={`shrink-0 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${STATUS_INK_CLASSES[comment.status]}`}
    >
      {comment.status}
    </span>
  )
}

/** @riviere-role ui-component */
export function UnreadReplyChip({ unread }: Readonly<{ unread: number }>): ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-ink)] uppercase">
      <span className="inline-block h-[6px] w-[6px] rounded-cad bg-[var(--cad-blue-ink)]" />
      {`${String(unread)} new`}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentReplyMeta({
  comment,
}: Readonly<{ comment: MockupThread }>): ReactElement {
  return (
    <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
      {`${String(comment.messages)} messages · replied ${comment.lastReply.toLowerCase()}`}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentFoot({
  comment,
  onOpenThread,
}: Readonly<{
  readonly comment: MockupThread
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <span className="flex items-center justify-between gap-3">
      {comment.unread > 0 ? (
        <UnreadReplyChip unread={comment.unread} />
      ) : (
        <CommentReplyMeta comment={comment} />
      )}
      <OpenThreadControl comment={comment} onOpenThread={onOpenThread} />
    </span>
  )
}

/** @riviere-role ui-component */
export function OpenThreadControl({
  comment,
  onOpenThread,
}: Readonly<{
  readonly comment: MockupThread
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <button
      type="button"
      aria-label={`Open comment ${comment.id}`}
      onClick={() => {
        onOpenThread(comment.id)
      }}
      className="-m-1 flex cursor-pointer items-center gap-1 border-0 bg-transparent p-1 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink)] uppercase"
    >
      Open
      <ArrowUpRight size={13} aria-hidden="true" />
    </button>
  )
}

/** @riviere-role ui-component */
export function CommentCounts({
  comments,
}: Readonly<{ readonly comments: readonly MockupThread[] }>): ReactElement {
  const openCount = comments.filter((comment) => comment.status === 'open').length
  const unreadCount = comments.reduce((total, comment) => total + comment.unread, 0)
  return (
    <span className="flex items-center gap-3 font-mono text-[10.5px] tracking-wider uppercase">
      <span className="font-semibold text-[var(--cad-ink)]">Comments</span>
      <span className="text-[var(--cad-ink-2)]">{`${String(openCount)} open`}</span>
      {unreadCount === 0 ? null : <UnreadReplyChip unread={unreadCount} />}
    </span>
  )
}

/** @riviere-role ui-component */
export function CommentAnchorMark({ ordinal }: Readonly<{ ordinal: number }>): ReactElement {
  return (
    <sup className="ml-0.5 font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
      {String(ordinal)}
    </sup>
  )
}

/** @riviere-role ui-component */
export function CommentAnchorLabel({ ordinal }: Readonly<{ ordinal: number }>): ReactElement {
  return (
    <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
      {`Passage ${String(ordinal)}`}
    </span>
  )
}
