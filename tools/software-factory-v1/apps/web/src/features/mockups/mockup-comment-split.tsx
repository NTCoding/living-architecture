import { useState, type ReactElement } from 'react'
import {
  CommentAnchorLabel,
  CommentAnchorMark,
  CommentFoot,
  CommentMessage,
  CommentPassageQuote,
  CommentStatusWord,
  UnreadReplyChip,
  commentSlotOrder,
  type CommentSlot,
  type CommentSlots,
} from './mockup-comment-pieces'
import { MockupDocumentColumn } from './mockup-written-document'

function SplitListRow({
  slot,
  active,
  onSelect,
}: Readonly<{
  readonly slot: CommentSlot
  readonly active: boolean
  readonly onSelect: () => void
}>): ReactElement {
  return (
    <button
      type="button"
      aria-label={`Show the comment on passage ${String(slot.ordinal)}`}
      aria-pressed={active}
      onClick={onSelect}
      className="flex w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-3 py-1.5 text-left"
    >
      <span className="flex items-baseline gap-2">
        <span className="font-mono text-[10.5px] text-[var(--cad-blue-ink)]">
          {active ? '▶' : '·'}
        </span>
        <CommentAnchorLabel ordinal={slot.ordinal} />
        <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          {slot.comment.id}
        </span>
      </span>
      {slot.comment.unread > 0 ? (
        <UnreadReplyChip unread={slot.comment.unread} />
      ) : (
        <CommentStatusWord comment={slot.comment} />
      )}
    </button>
  )
}

function SplitDetail({
  slot,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <article
      data-comment-surface="pane"
      data-comment-anchor={slot.comment.id}
      className="flex flex-1 flex-col px-3.5 pt-3 pb-3"
    >
      <div className="flex items-baseline justify-between gap-3">
        <CommentAnchorLabel ordinal={slot.ordinal} />
        <CommentStatusWord comment={slot.comment} />
      </div>
      <div className="mt-2">
        <CommentMessage comment={slot.comment} />
      </div>
      <div className="mt-1.5">
        <CommentPassageQuote comment={slot.comment} />
      </div>
      <div className="mt-2 border-t border-[var(--cad-line-soft)] pt-2">
        <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          Agent
        </span>
        <span className="mt-1 block text-[12.5px] leading-[1.45] text-[var(--cad-ink)]">
          {slot.comment.agent}
        </span>
      </div>
      <div className="mt-2.5 flex-1 rounded-cad border border-[var(--cad-line)] px-2.5 py-2 text-[12.5px] leading-[1.45] text-[var(--cad-ink)]">
        Reply to this comment
      </div>
      <div className="mt-2.5 border-t border-[var(--cad-line-soft)] pt-2">
        <CommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function SplitComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const [activeOrdinal, setActiveOrdinal] = useState(slots.problem.ordinal)
  const activeSlot = activeOrdinal === slots.maintainer.ordinal ? slots.maintainer : slots.problem
  return (
    <div className="flex items-stretch">
      <MockupDocumentColumn
        maintainerMarker={<CommentAnchorMark ordinal={slots.maintainer.ordinal} />}
        problemMarker={<CommentAnchorMark ordinal={slots.problem.ordinal} />}
      />
      <section
        aria-label="Comments, one at a time"
        className="cad-comment-sheet flex w-[400px] shrink-0 flex-col self-stretch rounded-cad"
      >
        <div className="divide-y divide-[var(--cad-line-soft)] border-b border-[var(--cad-line-soft)] py-1">
          {commentSlotOrder(slots).map((slot) => (
            <SplitListRow
              key={slot.comment.id}
              slot={slot}
              active={activeOrdinal === slot.ordinal}
              onSelect={() => {
                setActiveOrdinal(slot.ordinal)
              }}
            />
          ))}
        </div>
        <SplitDetail slot={activeSlot} onOpenThread={onOpenThread} />
      </section>
    </div>
  )
}
