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

function DockCommentCard({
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
  const cardClass = active ? 'cad-dock-extruded -ml-4 mr-1 px-3.5 py-3' : 'cad-dock-flush px-3 py-2.5'
  const badgeClass = active
    ? 'border-[var(--cad-blue)] bg-[var(--cad-navy)] text-[var(--cad-navy-ink)]'
    : 'border-[var(--cad-line)] bg-[var(--cad-paper-card)] text-[var(--cad-ink)]'

  return (
    <article
      data-comment-surface="liquid-dock"
      data-comment-anchor={slot.comment.id}
      data-comment-active={active ? 'true' : 'false'}
      className={cardClass}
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
            className={`grid h-[19px] w-[19px] shrink-0 place-items-center rounded-cad border font-mono text-[10.5px] font-semibold ${badgeClass}`}
          >
            {String(slot.ordinal)}
          </span>
          <CadCommentAuthorLabel comment={slot.comment} />
        </button>
        <CadCommentStatusWord comment={slot.comment} />
      </div>

      <div className="mt-2">
        <CadCommentMessage comment={slot.comment} />
      </div>

      <div className="mt-1.5">
        <CadCommentPassageQuote comment={slot.comment} />
      </div>

      <div className="mt-2.5 border-t border-[var(--cad-line-soft)] pt-2">
        <CadCommentFoot comment={slot.comment} onOpenThread={onOpenThread} />
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function LiquidDockComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CadCommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = cadCommentSlotOrder(slots)

  return (
    <div className="flex items-stretch gap-4 pb-3">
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
      <aside
        aria-label="Tinted liquid glass dock comments"
        className="cad-liquid-dock flex w-[372px] shrink-0 flex-col py-3 pr-3 pl-5"
      >
        <div
          aria-hidden="true"
          className="cad-dock-ruler pointer-events-none absolute inset-y-2 left-1.5 w-[5px]"
        />
        <div className="mb-3 flex items-center justify-between border-b border-[var(--cad-line-soft)] pb-2">
          <CadCommentCounts comments={orderedSlots.map((slot) => slot.comment)} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-blue-ink)] uppercase">
            GLASS RAIL
          </span>
        </div>
        <div className="space-y-3">
          {orderedSlots.map((slot) => (
            <DockCommentCard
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
