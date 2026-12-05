import type { ReactElement } from 'react'
import {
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

function SideCard({
  slot,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <article
      data-comment-surface="card"
      data-comment-anchor={slot.comment.id}
      className="cad-comment-sheet rounded-cad px-3.5 py-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-baseline gap-2">
          <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-cad border border-[var(--cad-line)] font-mono text-[10.5px] font-semibold text-[var(--cad-ink)]">
            {String(slot.ordinal)}
          </span>
          <CommentAuthorLabel comment={slot.comment} />
        </span>
        <CommentStatusWord comment={slot.comment} />
      </div>
      <div className="mt-2">
        <CommentMessage comment={slot.comment} />
      </div>
      <div className="mt-1.5">
        <CommentPassageQuote comment={slot.comment} />
      </div>
      <div className="mt-2.5 border-t border-[var(--cad-line-soft)] pt-2">
        <CommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function SideCardComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="flex items-stretch gap-4">
      <MockupDocumentColumn
        maintainerMarker={<CommentAnchorMark ordinal={slots.maintainer.ordinal} />}
        problemMarker={<CommentAnchorMark ordinal={slots.problem.ordinal} />}
      />
      <aside aria-label="Comments beside the page" className="w-[360px] shrink-0">
        <div className="px-1 pb-2">
          <CommentCounts comments={commentSlotOrder(slots).map((slot) => slot.comment)} />
        </div>
        <div className="space-y-2.5">
          {commentSlotOrder(slots).map((slot) => (
            <SideCard key={slot.comment.id} slot={slot} onOpenThread={onOpenThread} />
          ))}
        </div>
      </aside>
    </div>
  )
}
