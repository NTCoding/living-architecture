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
import { MockupWrittenDocument } from './mockup-written-document'

function InsetEntry({
  slot,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <article
      data-comment-surface="inset"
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
export function InsetPanelComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="cad-comment-sheet flex items-stretch overflow-hidden rounded-cad">
      <div className="min-w-0 flex-1 px-4 py-3.5">
        <article className="cad-prose-measure mx-auto">
          <MockupWrittenDocument
            maintainerMarker={<CommentAnchorMark ordinal={slots.maintainer.ordinal} />}
            problemMarker={<CommentAnchorMark ordinal={slots.problem.ordinal} />}
          />
        </article>
      </div>
      <aside
        aria-label="Comments cut into the page"
        className="cad-comment-inset w-[380px] shrink-0 px-4 py-3.5"
      >
        <div className="border-b border-[var(--cad-line)] pb-2">
          <CommentCounts comments={commentSlotOrder(slots).map((slot) => slot.comment)} />
        </div>
        <div className="divide-y divide-[var(--cad-line)]">
          {commentSlotOrder(slots).map((slot) => (
            <InsetEntry key={slot.comment.id} slot={slot} onOpenThread={onOpenThread} />
          ))}
        </div>
      </aside>
    </div>
  )
}
