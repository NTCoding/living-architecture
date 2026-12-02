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

function navySlateSurfaceClass(active: boolean, resolved: boolean): string {
  if (active) {
    return 'cad-navy-slate cad-navy-slate-active'
  }
  return resolved ? 'cad-navy-slate cad-navy-slate-recessed' : 'cad-navy-slate'
}

function NavyTelemetryCard({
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
  const slateClass = navySlateSurfaceClass(active, slot.comment.status === 'resolved')

  return (
    <article
      data-comment-surface="navy-slate"
      data-comment-anchor={slot.comment.id}
      data-comment-active={active ? 'true' : 'false'}
      className={`${slateClass} px-3.5 py-3`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-pressed={active}
          aria-label={`Focus comment on passage ${String(slot.ordinal)}`}
          onClick={onSelect}
          className="flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left"
        >
          <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-cad border border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] font-mono text-[10.5px] font-semibold text-[var(--cad-navy-ink)]">
            {String(slot.ordinal)}
          </span>
          <CadCommentAuthorLabel comment={slot.comment} tone="dark" />
        </button>
        <CadCommentStatusWord comment={slot.comment} tone="dark" />
      </div>

      <div className="mt-2.5">
        <CadCommentMessage comment={slot.comment} tone="dark" />
      </div>

      <div className="cad-navy-quote-well mt-2.5 px-2.5 py-1.5">
        <CadCommentPassageQuote comment={slot.comment} tone="dark" />
      </div>

      <div className="cad-navy-divider mt-2.5 border-t pt-2">
        <CadCommentFoot comment={slot.comment} onOpenThread={onOpenThread} tone="dark" />
      </div>
    </article>
  )
}

/** @riviere-role ui-component */
export function NavySlateComments({
  slots,
  onOpenThread,
}: Readonly<{
  readonly slots: CadCommentSlots
  readonly onOpenThread: (threadId: string) => void
}>): ReactElement {
  const [activeId, setActiveId] = useState(slots.problem.comment.id)
  const orderedSlots = cadCommentSlotOrder(slots)

  return (
    <div className="flex items-stretch gap-5 pb-3">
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
      <aside aria-label="Navy telemetry slate comments" className="w-[368px] shrink-0">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <CadCommentCounts comments={orderedSlots.map((slot) => slot.comment)} />
          <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            CMD LAYER
          </span>
        </div>
        <div className="space-y-3.5">
          {orderedSlots.map((slot) => (
            <NavyTelemetryCard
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
