import type { ReactElement } from 'react'
import {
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

function PassageFootnote({
  slot,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <div className="mt-3">
      <div className="mb-2 h-px w-full bg-[var(--cad-ink-2)] opacity-40" />
      <div
        data-comment-surface="footnote"
        data-comment-anchor={slot.comment.id}
        className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper)] px-3 py-2.5"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="flex items-baseline gap-2">
            <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
              {String(slot.ordinal)}
            </span>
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
      </div>
    </div>
  )
}

/** @riviere-role ui-component */
export function UnderPassageComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <MockupDocumentColumn
      maintainerMarker={<CommentAnchorMark ordinal={slots.maintainer.ordinal} />}
      maintainerAfter={
        <PassageFootnote slot={slots.maintainer} onOpenThread={onOpenThread} />
      }
      problemMarker={<CommentAnchorMark ordinal={slots.problem.ordinal} />}
      problemAfter={<PassageFootnote slot={slots.problem} onOpenThread={onOpenThread} />}
    />
  )
}
