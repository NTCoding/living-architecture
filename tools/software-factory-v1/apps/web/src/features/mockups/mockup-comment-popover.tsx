import { useState, type ReactElement } from 'react'
import {
  CommentAnchorLabel,
  CommentFoot,
  CommentMessage,
  CommentPassageQuote,
  CommentStatusWord,
  type CommentSlot,
  type CommentSlots,
} from './mockup-comment-pieces'
import { MockupDocumentColumn } from './mockup-written-document'

function PassagePopover({
  slot,
  open,
  onToggle,
  onOpenThread,
}: Readonly<{
  readonly slot: CommentSlot
  readonly open: boolean
  readonly onToggle: () => void
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  return (
    <span className="relative ml-1 inline-block align-baseline">
      <button
        type="button"
        aria-label={`Show the comment on passage ${String(slot.ordinal)}`}
        aria-expanded={open}
        onClick={onToggle}
        className="cursor-pointer rounded-cad border border-[var(--cad-ink-2)] bg-[var(--cad-paper-card)] px-1.5 py-px align-baseline font-mono text-[10.5px] leading-none font-semibold text-[var(--cad-ink)]"
      >
        {String(slot.ordinal)}
      </button>
      {open ? (
        <span className="absolute top-[calc(100%+7px)] left-0 z-20 block w-[300px]">
          <span className="ml-3 block h-[9px] w-[9px] -mb-[5px] rotate-45 border-t border-l border-[var(--cad-line)] bg-[var(--cad-paper-card)]" />
          <span
            data-comment-surface="bubble"
            data-comment-anchor={slot.comment.id}
            className="cad-comment-float block rounded-cad border border-[var(--cad-line)] px-3 py-2.5"
          >
            <span className="flex items-baseline justify-between gap-3">
              <CommentAnchorLabel ordinal={slot.ordinal} />
              <CommentStatusWord comment={slot.comment} />
            </span>
            <span className="mt-1.5 block">
              <CommentMessage comment={slot.comment} />
            </span>
            <span className="mt-1.5 block">
              <CommentPassageQuote comment={slot.comment} />
            </span>
            <span className="mt-2 block border-t border-[var(--cad-line-soft)] pt-1.5">
              <CommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
            </span>
          </span>
        </span>
      ) : null}
    </span>
  )
}

/** @riviere-role ui-component */
export function PopoverComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const [openOrdinal, setOpenOrdinal] = useState(slots.problem.ordinal)
  const toggleOrdinal = (ordinal: number): void => {
    setOpenOrdinal((current) => (current === ordinal ? 0 : ordinal))
  }
  return (
    <div className="pb-20">
      <MockupDocumentColumn
        maintainerMarker={
          <PassagePopover
            slot={slots.maintainer}
            open={openOrdinal === slots.maintainer.ordinal}
            onToggle={() => {
              toggleOrdinal(slots.maintainer.ordinal)
            }}
            onOpenThread={onOpenThread}
          />
        }
        problemMarker={
          <PassagePopover
            slot={slots.problem}
            open={openOrdinal === slots.problem.ordinal}
            onToggle={() => {
              toggleOrdinal(slots.problem.ordinal)
            }}
            onOpenThread={onOpenThread}
          />
        }
      />
    </div>
  )
}
