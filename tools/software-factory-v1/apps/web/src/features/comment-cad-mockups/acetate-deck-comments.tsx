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

function layerStatusTone(active: boolean, status: 'open' | 'resolved'): string {
  if (active) {
    return status === 'open'
      ? 'text-[var(--cad-navy-blue-ink)]'
      : 'text-[var(--cad-navy-teal-ink)]'
  }
  return status === 'open' ? 'text-[var(--cad-blue-ink)]' : 'text-[var(--cad-teal-ink)]'
}

function LayerIndexTab({
  slot,
  active,
  onSelect,
}: Readonly<{
  readonly slot: CadCommentSlot
  readonly active: boolean
  readonly onSelect: () => void
}>): ReactElement {
  const containerClass = active ? 'cad-acetate-index-active' : 'cad-acetate-index-idle'
  const idClass = active ? 'text-[var(--cad-navy-ink)]' : 'text-[var(--cad-ink)]'
  const statusClass = layerStatusTone(active, slot.comment.status)

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`Show the comment on passage ${String(slot.ordinal)}`}
      onClick={onSelect}
      className={`${containerClass} flex flex-1 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left`}
    >
      <span className={`font-mono text-[10.5px] font-semibold tracking-wider uppercase ${idClass}`}>
        {`0${String(slot.ordinal)} · ${slot.comment.id}`}
      </span>
      <span
        className={`font-mono text-[10.5px] font-semibold tracking-wider uppercase ${statusClass}`}
      >
        {slot.comment.unread > 0 ? `${String(slot.comment.unread)} new` : slot.comment.status}
      </span>
    </button>
  )
}

/** @riviere-role ui-component */
export function AcetateDeckComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CadCommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const orderedSlots = cadCommentSlotOrder(slots)
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const activeSlot = orderedSlots.find((slot) => slot.comment.id === activeId) ?? slots.problem
  const backSlot =
    orderedSlots.find((slot) => slot.comment.id !== activeSlot.comment.id) ?? slots.maintainer

  return (
    <div className="flex items-stretch gap-5 pb-4">
      <CadMockupDocumentColumn
        activeAnchorId={activeSlot.comment.id}
        onSelectAnchor={setActiveId}
        maintainerMarker={
          <CadCommentAnchorMark
            ordinal={slots.maintainer.ordinal}
            active={activeSlot.comment.id === slots.maintainer.comment.id}
          />
        }
        problemMarker={
          <CadCommentAnchorMark
            ordinal={slots.problem.ordinal}
            active={activeSlot.comment.id === slots.problem.comment.id}
          />
        }
      />
      <aside aria-label="Layered acetate deck comments" className="w-[376px] shrink-0">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <CadCommentCounts comments={orderedSlots.map((slot) => slot.comment)} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            {`LAYER 0${String(activeSlot.ordinal)} / 0${String(orderedSlots.length)}`}
          </span>
        </div>

        <div className="relative pr-3 pb-3.5">
          <div
            aria-hidden="true"
            className="cad-acetate-back pointer-events-none absolute top-3 right-0 bottom-0 left-3"
          />

          <article
            data-comment-surface="acetate-deck"
            data-comment-anchor={activeSlot.comment.id}
            className="cad-acetate-front"
          >
            <div className="cad-acetate-cap flex items-center justify-between gap-3 px-3.5 py-2">
              <span className="flex items-center gap-2">
                <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-navy-blue-ink)] uppercase">
                  {`PASSAGE ${String(activeSlot.ordinal)}`}
                </span>
                <CadCommentAuthorLabel comment={activeSlot.comment} tone="dark" />
              </span>
              <CadCommentStatusWord comment={activeSlot.comment} tone="dark" />
            </div>

            <div className="px-3.5 py-3">
              <CadCommentMessage comment={activeSlot.comment} />
              <div className="cad-prism-quote-well mt-2.5 px-2.5 py-1.5">
                <CadCommentPassageQuote comment={activeSlot.comment} />
              </div>
              <div className="mt-3 border-t border-[var(--cad-line-soft)] pt-2">
                <CadCommentFoot comment={activeSlot.comment} onOpenThread={onOpenThread} />
              </div>
            </div>
          </article>
        </div>

        <div className="mt-3.5 flex items-center gap-2">
          {orderedSlots.map((slot) => (
            <LayerIndexTab
              key={slot.comment.id}
              slot={slot}
              active={slot.comment.id === activeSlot.comment.id}
              onSelect={() => {
                setActiveId(slot.comment.id)
              }}
            />
          ))}
        </div>

        <p className="m-0 mt-2 px-1 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
          {`Behind: Passage ${String(backSlot.ordinal)} (${backSlot.comment.id} · ${backSlot.comment.status})`}
        </p>
      </aside>
    </div>
  )
}
