import { useState, type ReactElement } from 'react'
import { CadMockupDocumentColumn } from './comment-cad-document'
import {
  CadCommentAnchorMark,
  CadCommentAuthorLabel,
  CadCommentCounts,
  CadCommentFoot,
  CadCommentMessage,
  CadCommentPassageQuote,
  CadCommentStatusWord,
  cadCommentSlotOrder,
  type CadCommentSlot,
  type CadCommentSlots,
} from './comment-cad-pieces'

function PrismLeader({ active }: Readonly<{ readonly active: boolean }>): ReactElement {
  const strokeToken = active ? 'var(--cad-blue)' : 'var(--cad-line)'
  return (
    <svg
      width="28"
      height="24"
      viewBox="0 0 28 24"
      fill="none"
      aria-hidden="true"
      className="mt-4 shrink-0"
    >
      <circle
        cx="5"
        cy="12"
        r="3.5"
        stroke={strokeToken}
        strokeWidth="1.25"
        fill="var(--cad-paper-card)"
      />
      <circle cx="5" cy="12" r="1.4" fill={active ? 'var(--cad-blue)' : 'var(--cad-ink-2)'} />
      <line x1="8.5" y1="12" x2="28" y2="12" stroke={strokeToken} strokeWidth="1.25" />
    </svg>
  )
}

function prismSurfaceClass(active: boolean, resolved: boolean): string {
  if (active) {
    return 'cad-prism-card cad-prism-card-active'
  }
  return resolved ? 'cad-prism-card cad-prism-card-recessed' : 'cad-prism-card'
}

function LiquidPrismCard({
  slot,
  active,
  onSelect,
  onOpenThread,
}: Readonly<{
  readonly slot: CadCommentSlot
  readonly active: boolean
  readonly onSelect: () => void
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const surfaceClass = prismSurfaceClass(active, slot.comment.status === 'resolved')
  const indexClass = active
    ? 'border-[var(--cad-blue)] bg-[var(--cad-navy)] text-[var(--cad-navy-ink)]'
    : 'border-[var(--cad-line)] bg-[var(--cad-paper-card)] text-[var(--cad-ink)]'

  return (
    <div className="flex items-start">
      <PrismLeader active={active} />
      <article
        data-comment-surface="prism"
        data-comment-anchor={slot.comment.id}
        data-comment-active={active ? 'true' : 'false'}
        className={`${surfaceClass} min-w-0 flex-1 px-3.5 py-3`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-pressed={active}
            aria-label={`Focus comment on passage ${String(slot.ordinal)}`}
            onClick={onSelect}
            className="flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left"
          >
            <span
              className={`grid h-[20px] w-[20px] shrink-0 place-items-center rounded-cad border font-mono text-[10.5px] font-semibold ${indexClass}`}
            >
              {String(slot.ordinal)}
            </span>
            <CadCommentAuthorLabel comment={slot.comment} />
          </button>
          <CadCommentStatusWord comment={slot.comment} />
        </div>

        <div className="mt-2.5">
          <CadCommentMessage comment={slot.comment} />
        </div>

        <div className="cad-prism-quote-well mt-2.5 px-2.5 py-1.5">
          <CadCommentPassageQuote comment={slot.comment} />
        </div>

        <div className="mt-2.5 border-t border-[var(--cad-line-soft)] pt-2">
          <CadCommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
        </div>
      </article>
    </div>
  )
}

/** @riviere-role ui-component */
export function LiquidPrismComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CadCommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = cadCommentSlotOrder(slots)

  return (
    <div className="flex items-stretch pb-3">
      <CadMockupDocumentColumn
        activeAnchorId={activeId}
        onSelectAnchor={setActiveId}
        maintainerMarker={
          <CadCommentAnchorMark
            ordinal={slots.maintainer.ordinal}
            active={activeId === slots.maintainer.comment.id}
          />
        }
        problemMarker={
          <CadCommentAnchorMark
            ordinal={slots.problem.ordinal}
            active={activeId === slots.problem.comment.id}
          />
        }
      />
      <aside aria-label="Liquid glass prism comments" className="w-[388px] shrink-0">
        <div className="mb-2.5 flex items-center justify-between pr-1 pl-7">
          <CadCommentCounts comments={orderedSlots.map((slot) => slot.comment)} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            Z+24
          </span>
        </div>
        <div className="space-y-3.5">
          {orderedSlots.map((slot) => (
            <LiquidPrismCard
              key={slot.comment.id}
              slot={slot}
              active={activeId === slot.comment.id}
              onSelect={() => {
                setActiveId(slot.comment.id)
              }}
              onOpenThread={onOpenThread}
            />
          ))}
        </div>
      </aside>
    </div>
  )
}
