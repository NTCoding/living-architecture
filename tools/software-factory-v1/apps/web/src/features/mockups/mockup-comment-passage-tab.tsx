import type { ReactElement } from 'react'
import {
  CommentAnchorLabel,
  CommentAnchorMark,
  CommentAuthorLabel,
  CommentFoot,
  CommentMessage,
  CommentPassageQuote,
  CommentStatusWord,
  type CommentSlot,
  type CommentSlots,
} from './mockup-comment-pieces'
import { MockupDocumentColumn } from './mockup-written-document'

function PassageTabComment({
  slot,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="mt-2.5 flex flex-col items-end">
      <span className="cad-comment-tab relative z-10 -mb-px flex items-baseline gap-2 rounded-t-cad px-2.5 pt-1 pb-1.5">
        <CommentAnchorLabel ordinal={slot.ordinal} />
        <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          {slot.comment.id}
        </span>
      </span>
      <div
        data-comment-surface="tab"
        data-comment-anchor={slot.comment.id}
        className="cad-comment-sheet w-[340px] rounded-b-cad border border-[var(--cad-line)] px-3 py-2.5"
      >
        <div className="flex items-baseline justify-between gap-3">
          <CommentAuthorLabel comment={slot.comment} />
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
      </div>
    </div>
  )
}

/** @riviere-role ui-component */
export function PassageTabComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <MockupDocumentColumn
      maintainerMarker={<CommentAnchorMark ordinal={slots.maintainer.ordinal} />}
      maintainerAfter={<PassageTabComment slot={slots.maintainer} onOpenThread={onOpenThread} />}
      problemMarker={<CommentAnchorMark ordinal={slots.problem.ordinal} />}
      problemAfter={<PassageTabComment slot={slots.problem} onOpenThread={onOpenThread} />}
    />
  )
}
