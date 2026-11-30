import type { ReactElement } from 'react'
import {
  CommentAnchorMark,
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

function AnchoredStrip({
  slot,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <article
      data-comment-surface="strip"
      data-comment-anchor={slot.comment.id}
      className="flex items-start gap-3 px-3.5 py-2.5"
    >
      <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-cad border border-[var(--cad-line)] font-mono text-[10.5px] font-semibold text-[var(--cad-ink)]">
        {String(slot.ordinal)}
      </span>
      <span className="min-w-0 flex-1">
        <CommentPassageQuote comment={slot.comment} />
        <span className="mt-1 block">
          <CommentMessage comment={slot.comment} />
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <CommentStatusWord comment={slot.comment} />
        <CommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
      </span>
    </article>
  )
}

/** @riviere-role ui-component */
export function BottomStackComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="flex flex-col">
      <MockupDocumentColumn
        maintainerMarker={<CommentAnchorMark ordinal={slots.maintainer.ordinal} />}
        problemMarker={<CommentAnchorMark ordinal={slots.problem.ordinal} />}
      />
      <section
        aria-label="Comments docked at the bottom"
        className="cad-comment-sheet mt-2 rounded-cad"
      >
        <div className="border-b border-[var(--cad-line-soft)] px-3.5 py-2">
          <CommentCounts comments={commentSlotOrder(slots).map((slot) => slot.comment)} />
        </div>
        <div className="divide-y divide-[var(--cad-line-soft)]">
          {commentSlotOrder(slots).map((slot) => (
            <AnchoredStrip key={slot.comment.id} slot={slot} onOpenThread={onOpenThread} />
          ))}
        </div>
      </section>
    </div>
  )
}
