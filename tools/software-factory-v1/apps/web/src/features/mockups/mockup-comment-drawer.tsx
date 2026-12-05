import type { ReactElement } from 'react'
import {
  CommentAnchorLabel,
  CommentAnchorMark,
  CommentAuthorLabel,
  CommentCounts,
  CommentFoot,
  CommentMessage,
  CommentPassageQuote,
  CommentStatusWord,
  commentSlotOrder,
  type CommentSlot,
  type CommentSlots,
} from './mockup-comment-pieces'
import { MockupDocumentColumn } from './mockup-written-document'

function DrawerEntry({
  slot,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <article
      data-comment-surface="drawer"
      data-comment-anchor={slot.comment.id}
      className="py-3 first:pt-0 last:pb-0"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-baseline gap-2">
          <CommentAnchorLabel ordinal={slot.ordinal} />
          <CommentAuthorLabel comment={slot.comment} />
        </span>
        <CommentStatusWord comment={slot.comment} />
      </div>
      <div className="mt-1.5">
        <CommentMessage comment={slot.comment} />
      </div>
      <div className="mt-1.5">
        <CommentPassageQuote comment={slot.comment} />
      </div>
      <div className="mt-2">
        <CommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function DrawerComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="relative">
      <MockupDocumentColumn
        maintainerMarker={<CommentAnchorMark ordinal={slots.maintainer.ordinal} />}
        problemMarker={<CommentAnchorMark ordinal={slots.problem.ordinal} />}
      />
      <aside
        aria-label="Comment drawer"
        className="cad-comment-drawer absolute inset-y-0 right-0 flex w-[380px] flex-col rounded-l-cad px-4 py-3"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--cad-line-soft)] pb-2">
          <CommentCounts comments={commentSlotOrder(slots).map((slot) => slot.comment)} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            Drawer
          </span>
        </div>
        <div className="divide-y divide-[var(--cad-line-soft)]">
          {commentSlotOrder(slots).map((slot) => (
            <DrawerEntry key={slot.comment.id} slot={slot} onOpenThread={onOpenThread} />
          ))}
        </div>
      </aside>
      <span
        aria-hidden="true"
        className="cad-comment-float absolute top-4 right-[380px] z-10 grid h-[26px] w-[18px] place-items-center rounded-l-cad font-mono text-[12px] font-semibold text-[var(--cad-ink)]"
      >
        {'›'}
      </span>
    </div>
  )
}
